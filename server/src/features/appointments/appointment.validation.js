import mongoose from "mongoose";
import { HttpError } from "../auth/auth.validation.js";

const CLINIC_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(?:\.000)?Z$/;

function requireBody(body, allowedFields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A JSON object is required.");
  }
  if (Object.keys(body).some((field) => !allowedFields.includes(field))) {
    throw new HttpError(400, "The request contains unsupported fields.");
  }
}

export function validateObjectId(value, label) {
  if (typeof value !== "string" || !mongoose.isValidObjectId(value)) {
    throw new HttpError(400, `A valid ${label} is required.`);
  }
  return value;
}

export function validateClinicDate(value) {
  if (typeof value !== "string" || !CLINIC_DATE.test(value)) {
    throw new HttpError(400, "Date must use YYYY-MM-DD format.");
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new HttpError(400, "A valid calendar date is required.");
  }
  return value;
}

export function validateAvailabilityBody(body) {
  requireBody(body, ["doctorId", "startsAt"]);
  const doctorId = validateObjectId(body.doctorId, "Doctor ID");
  if (typeof body.startsAt !== "string" || !ISO_INSTANT.test(body.startsAt)) {
    throw new HttpError(400, "Start time must be an ISO UTC time with zero seconds.");
  }
  const startsAt = new Date(body.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    throw new HttpError(400, "A valid start time is required.");
  }
  return { doctorId, startsAt };
}

export function validateSlotBooking(body, allowedFields = ["slotId"]) {
  requireBody(body, allowedFields);
  const values = {
    slotId: validateObjectId(body.slotId, "availability slot ID"),
  };
  if (allowedFields.includes("patientId")) {
    values.patientId = validateObjectId(body.patientId, "Patient ID");
  }
  return values;
}

export function validateDateQuery(value) {
  if (value === undefined) return undefined;
  return validateClinicDate(value);
}

export function validateAppointmentId(value) {
  return validateObjectId(value, "appointment ID");
}

export function validateStatusBody(body, allowedStatuses) {
  requireBody(body, ["status"]);
  if (!allowedStatuses.includes(body.status)) {
    throw new HttpError(400, "The requested appointment status is not allowed.");
  }
  return body.status;
}
