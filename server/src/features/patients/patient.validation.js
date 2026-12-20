import { HttpError } from "../auth/auth.validation.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EDITABLE_FIELDS = new Set(["name", "email"]);

export function validateProfileUpdate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A JSON object is required.");
  }

  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => !EDITABLE_FIELDS.has(key))) {
    throw new HttpError(400, "Only name and email can be updated.");
  }

  const updates = {};

  if (Object.hasOwn(body, "name")) {
    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 100
    ) {
      throw new HttpError(400, "Name is required and must be at most 100 characters.");
    }
    updates.name = body.name.trim();
  }

  if (Object.hasOwn(body, "email")) {
    if (
      typeof body.email !== "string" ||
      body.email.trim().length > 254 ||
      !EMAIL_PATTERN.test(body.email.trim())
    ) {
      throw new HttpError(400, "A valid email address is required.");
    }
    updates.email = body.email.trim().toLowerCase();
  }

  return updates;
}
