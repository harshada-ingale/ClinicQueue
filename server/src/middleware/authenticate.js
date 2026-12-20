import jwt from "jsonwebtoken";
import User from "../features/auth/user.model.js";
import { COOKIE_NAME } from "../features/auth/auth.controller.js";

const TOKEN_ISSUER = "clinicqueue-api";
const TOKEN_AUDIENCE = "clinicqueue-client";

export async function authenticate(request, _response, next) {
  const token = request.cookies?.[COOKIE_NAME];
  if (!token) {
    return next({ status: 401, message: "Authentication required." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    const user = await User.findById(payload.sub);

    if (!user) {
      return next({ status: 401, message: "Authentication required." });
    }

    request.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return next({ status: 401, message: "Authentication required." });
    }
    return next(error);
  }
}
