import { HttpError } from "../auth/auth.validation.js";

const EDITABLE_FIELDS = new Set(["name", "specialization"]);

export function validateDoctorProfileUpdate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A JSON object is required.");
  }

  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => !EDITABLE_FIELDS.has(key))) {
    throw new HttpError(400, "Only name and specialization can be updated.");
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

  if (Object.hasOwn(body, "specialization")) {
    if (
      typeof body.specialization !== "string" ||
      !body.specialization.trim() ||
      body.specialization.trim().length > 100
    ) {
      throw new HttpError(400, "Specialization is required and must be at most 100 characters.");
    }
    updates.specialization = body.specialization.trim();
  }

  return updates;
}
