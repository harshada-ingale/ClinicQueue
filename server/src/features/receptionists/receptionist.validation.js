import { validateRegistration, HttpError } from "../auth/auth.validation.js";

const MAX_SEARCH_LENGTH = 100;

export function validatePatientSearch(search) {
  if (typeof search !== "string") {
    throw new HttpError(400, "Search must be a string.");
  }
  if (search.trim().length > MAX_SEARCH_LENGTH) {
    throw new HttpError(400, `Search must be at most ${MAX_SEARCH_LENGTH} characters.`);
  }
  return search.trim();
}

export function validatePatientRegistration(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A JSON object is required.");
  }

  const allowedFields = new Set(["name", "email", "password"]);
  if (Object.keys(body).some((field) => !allowedFields.has(field))) {
    throw new HttpError(400, "Only name, email, and password are accepted.");
  }

  return validateRegistration(body);
}
