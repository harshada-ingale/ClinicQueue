import jwt from "jsonwebtoken";
import User from "./user.model.js";
import {
  getTokenTtlSeconds,
  HttpError,
  validateLogin,
  validateRegistration,
} from "./auth.validation.js";

const COOKIE_NAME = "clinicqueue_token";
const TOKEN_ISSUER = "clinicqueue-api";
const TOKEN_AUDIENCE = "clinicqueue-client";
function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: getTokenTtlSeconds() * 1000,
    path: "/",
  };
}

function createToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: getTokenTtlSeconds(),
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    },
  );
}

function setAuthCookie(response, user) {
  response.cookie(COOKIE_NAME, createToken(user), cookieOptions());
}

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export async function register(request, response) {
  const input = validateRegistration(request.body);

  try {
    const user = await User.create({ ...input, role: "Patient" });
    setAuthCookie(response, user);
    response.status(201).json({ user: safeUser(user) });
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, "An account with that email already exists.");
    }
    throw error;
  }
}

export async function login(request, response) {
  const { email, password } = validateLogin(request.body);
  const user = await User.findOne({ email }).select("+password");

  if (!user || !(await user.comparePassword(password))) {
    throw new HttpError(401, "Invalid email or password.");
  }

  setAuthCookie(response, user);
  response.json({ user: safeUser(user) });
}

export function logout(_request, response) {
  const options = cookieOptions();
  delete options.maxAge;
  response.clearCookie(COOKIE_NAME, options);
  response.status(204).end();
}

export function currentUser(request, response) {
  response.json({ user: safeUser(request.user) });
}

export { COOKIE_NAME, cookieOptions };
