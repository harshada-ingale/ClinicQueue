const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const JWT_SECRET_MIN_LENGTH = 32;
const JWT_TTL_MIN_SECONDS = 60;
const JWT_TTL_MAX_SECONDS = 60 * 60;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireObjectBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A JSON object is required.");
  }
}

export function validateRegistration(body) {
  requireObjectBody(body);
  const { name, email, password } = body;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100
  ) {
    throw new HttpError(400, "Name is required and must be at most 100 characters.");
  }

  if (
    typeof email !== "string" ||
    email.trim().length > 254 ||
    !EMAIL_PATTERN.test(email.trim())
  ) {
    throw new HttpError(400, "A valid email address is required.");
  }

  if (
    typeof password !== "string" ||
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new HttpError(400, "Password must be at least 12 characters and no more than 72 bytes.");
  }

  return {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
  };
}

export function validateLogin(body) {
  requireObjectBody(body);
  const { email, password } = body;

  if (
    typeof email !== "string" ||
    email.trim().length > 254 ||
    !EMAIL_PATTERN.test(email.trim()) ||
    typeof password !== "string" ||
    !password.length ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw new HttpError(400, "A valid email and password are required.");
  }

  return { email: email.trim().toLowerCase(), password };
}

export function validateAuthConfig() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < JWT_SECRET_MIN_LENGTH) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes.");
  }

  const clientOrigin = process.env.CLIENT_ORIGIN;
  try {
    const url = new URL(clientOrigin);
    if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
      throw new Error();
    }
  } catch {
    throw new Error("CLIENT_ORIGIN must be a valid HTTPS origin (or localhost for development).");
  }

  const tokenTtl = Number(process.env.JWT_EXPIRES_IN);
  if (!Number.isInteger(tokenTtl) || tokenTtl < JWT_TTL_MIN_SECONDS || tokenTtl > JWT_TTL_MAX_SECONDS) {
    throw new Error("JWT_EXPIRES_IN must be between 60 and 3600 seconds.");
  }
}

export function getTokenTtlSeconds() {
  const tokenTtl = Number(process.env.JWT_EXPIRES_IN);
  if (!Number.isInteger(tokenTtl) || tokenTtl < JWT_TTL_MIN_SECONDS || tokenTtl > JWT_TTL_MAX_SECONDS) {
    throw new Error("JWT_EXPIRES_IN must be between 60 and 3600 seconds.");
  }
  return tokenTtl;
}
