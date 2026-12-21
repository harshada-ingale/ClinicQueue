import mongoose from "mongoose";
import Appointment from "./appointment.model.js";
import Availability from "./availability.model.js";
import DailyToken from "./daily-token.model.js";
import User from "../auth/user.model.js";
import { HttpError } from "../auth/auth.validation.js";
import {
  validateAppointmentId,
  validateAvailabilityBody,
  validateClinicDate,
  validateDateQuery,
  validateSlotBooking,
  validateStatusBody,
} from "./appointment.validation.js";

const ACTIVE_STATUSES = ["Booked", "Checked In", "In Progress"];
const CLINIC_TIME_ZONE = process.env.CLINIC_TIME_ZONE || "Asia/Kolkata";
const DEFAULT_DURATION_MINUTES = 15;
const configuredDuration = Number(process.env.APPOINTMENT_DURATION_MINUTES);
const APPOINTMENT_DURATION_MINUTES = process.env.APPOINTMENT_DURATION_MINUTES === undefined
  ? DEFAULT_DURATION_MINUTES
  : configuredDuration;

try {
  new Intl.DateTimeFormat("en", { timeZone: CLINIC_TIME_ZONE });
} catch {
  throw new Error("CLINIC_TIME_ZONE must be a valid IANA timezone.");
}
if (
  !Number.isInteger(APPOINTMENT_DURATION_MINUTES) ||
  APPOINTMENT_DURATION_MINUTES < 5 ||
  APPOINTMENT_DURATION_MINUTES > 60 ||
  60 % APPOINTMENT_DURATION_MINUTES !== 0
) {
  throw new Error("APPOINTMENT_DURATION_MINUTES must be a divisor of 60 between 5 and 60.");
}

let indexesReady;

async function ensureAppointmentIndexes() {
  if (!indexesReady) {
    indexesReady = Promise.all([
      Availability.init(),
      DailyToken.init(),
      Appointment.init(),
    ]).catch((error) => {
      indexesReady = undefined;
      throw error;
    });
  }
  await indexesReady;
}

function clinicDateFor(instant) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function clinicMinuteOfDay(instant) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: CLINIC_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return Number(values.hour) * 60 + Number(values.minute);
}

function currentClinicDate() {
  return clinicDateFor(new Date());
}

function safeUser(user) {
  if (!user) return null;
  return {
    id: user._id.toString(),
    name: user.name,
    ...(user.specialization ? { specialization: user.specialization } : {}),
  };
}

function safeSlot(slot) {
  return {
    id: slot._id.toString(),
    doctor: safeUser(slot.doctorId),
    startsAt: slot.startsAt.toISOString(),
    endsAt: slot.endsAt.toISOString(),
  };
}

function safeAppointment(appointment, queuePosition) {
  const active = ACTIVE_STATUSES.includes(appointment.status);
  return {
    id: appointment._id.toString(),
    patient: safeUser(appointment.patientId),
    doctor: safeUser(appointment.doctorId),
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt.toISOString(),
    clinicDate: appointment.clinicDate,
    tokenNumber: appointment.tokenNumber,
    status: appointment.status,
    queuePosition: active ? queuePosition : null,
    estimatedWaitMinutes: active
      ? Math.max(0, queuePosition - 1) * APPOINTMENT_DURATION_MINUTES
      : 0,
  };
}

function duplicateAsConflict(error) {
  if (error?.code === 11000) {
    throw new HttpError(409, "That time slot is no longer available.");
  }
  throw error;
}

async function nextDailyToken(doctorId, clinicDate) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const counter = await DailyToken.findOneAndUpdate(
        { doctorId, clinicDate },
        { $inc: { lastToken: 1 }, $setOnInsert: { doctorId, clinicDate } },
        { new: true, upsert: true, runValidators: true },
      );
      return counter.lastToken;
    } catch (error) {
      if (error?.code !== 11000 || attempt === 2) throw error;
    }
  }
  throw new Error("Daily token allocation did not complete.");
}

async function createBooking({ patientId, createdBy, slotId }) {
  await ensureAppointmentIndexes();
  const slot = await Availability.findOneAndUpdate(
    { _id: slotId, isOpen: true, startsAt: { $gt: new Date() } },
    { $set: { isOpen: false } },
    { new: true },
  ).populate({
    path: "doctorId",
    select: "name specialization role",
  });
  if (!slot) {
    if (!await Availability.exists({ _id: slotId })) {
      throw new HttpError(404, "Availability slot not found.");
    }
    throw new HttpError(409, "That time slot is no longer available.");
  }
  if (slot.doctorId?.role !== "Doctor") {
    await Availability.updateOne({ _id: slot._id }, { $set: { isOpen: true } });
    throw new HttpError(404, "Availability slot not found.");
  }

  try {
    const tokenNumber = await nextDailyToken(slot.doctorId._id, slot.clinicDate);
    const appointment = await Appointment.create({
      patientId,
      doctorId: slot.doctorId._id,
      slotId: slot._id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      clinicDate: slot.clinicDate,
      tokenNumber,
      status: "Booked",
      active: true,
      createdBy,
    });
    await appointment.populate([
      { path: "patientId", select: "name" },
      { path: "doctorId", select: "name specialization" },
    ]);
    return appointment;
  } catch (error) {
    if (!await Appointment.exists({ slotId: slot._id, active: true })) {
      await Availability.updateOne({ _id: slot._id }, { $set: { isOpen: true } });
    }
    duplicateAsConflict(error);
  }
}

async function queuePositions(appointments) {
  const groups = new Map();
  for (const appointment of appointments) {
    if (!ACTIVE_STATUSES.includes(appointment.status)) continue;
    const doctorId = appointment.doctorId?._id || appointment.doctorId;
    const key = `${doctorId.toString()}:${appointment.clinicDate}`;
    if (!groups.has(key)) groups.set(key, { doctorId, clinicDate: appointment.clinicDate });
  }

  const positions = new Map();
  await Promise.all([...groups.entries()].map(async ([key, group]) => {
    const activeAppointments = await Appointment.find({
      doctorId: group.doctorId,
      clinicDate: group.clinicDate,
      status: { $in: ACTIVE_STATUSES },
    }).select("_id tokenNumber");
    activeAppointments
      .sort((left, right) => left.tokenNumber - right.tokenNumber)
      .forEach((appointment, index) => {
        positions.set(`${key}:${appointment._id.toString()}`, index + 1);
      });
  }));
  return new Map(appointments.map((appointment) => {
    const doctorId = appointment.doctorId?._id || appointment.doctorId;
    const key = `${doctorId.toString()}:${appointment.clinicDate}`;
    return [
      appointment._id.toString(),
      positions.get(`${key}:${appointment._id.toString()}`) || 0,
    ];
  }));
}

async function serializeAppointments(appointments) {
  if (!appointments.length) return [];
  await Promise.all(appointments.map((appointment) => appointment.populate([
    { path: "patientId", select: "name" },
    { path: "doctorId", select: "name specialization" },
  ])));
  const positions = await queuePositions(appointments);
  return appointments.map((appointment) => safeAppointment(
    appointment,
    positions.get(appointment._id.toString()) || 0,
  ));
}

export async function listDoctors(_request, response) {
  const doctors = await User.find({ role: "Doctor" })
    .select("name specialization")
    .sort({ name: 1 })
    .lean();
  response.json({
    doctors: doctors.map((doctor) => ({
      id: doctor._id.toString(),
      name: doctor.name,
      specialization: doctor.specialization || "",
    })),
  });
}

export async function listReceptionistDoctors(_request, response) {
  const doctors = await User.find({ role: "Doctor" })
    .select("name specialization")
    .sort({ name: 1 })
    .lean();
  response.json({
    doctors: doctors.map((doctor) => ({
      id: doctor._id.toString(),
      name: doctor.name,
      specialization: doctor.specialization || "",
    })),
  });
}

export async function listAvailableDates(request, response) {
  const doctorId = request.query.doctorId;
  if (typeof doctorId !== "string" || !mongoose.isValidObjectId(doctorId)) {
    throw new HttpError(400, "A valid Doctor ID is required.");
  }
  const doctor = await User.findOne({ _id: doctorId, role: "Doctor" }).select("_id");
  if (!doctor) throw new HttpError(404, "Doctor not found.");

  const dates = await Availability.distinct("clinicDate", {
    doctorId,
    isOpen: true,
    startsAt: { $gt: new Date() },
  });
  response.json({ dates: dates.sort() });
}

export async function listAvailableSlots(request, response) {
  const doctorId = request.query.doctorId;
  const clinicDate = validateClinicDate(request.query.date);
  if (typeof doctorId !== "string" || !mongoose.isValidObjectId(doctorId)) {
    throw new HttpError(400, "A valid Doctor ID is required.");
  }
  const doctor = await User.findOne({ _id: doctorId, role: "Doctor" }).select("_id");
  if (!doctor) throw new HttpError(404, "Doctor not found.");

  const slots = await Availability.find({
    doctorId,
    clinicDate,
    startsAt: { $gt: new Date() },
  })
    .populate({ path: "doctorId", select: "name specialization" })
    .sort({ startsAt: 1 })
    .limit(200);
  const slotIds = slots.map((slot) => slot._id);
  const activeBookings = slotIds.length
    ? await Appointment.find({
      slotId: { $in: slotIds },
      active: true,
    }).select("slotId")
    : [];
  const bookedIds = new Set(activeBookings.map((appointment) => appointment.slotId.toString()));

  response.json({
    slots: slots
      .filter((slot) => slot.isOpen && !bookedIds.has(slot._id.toString()))
      .map(safeSlot),
  });
}

export async function bookOwnAppointment(request, response) {
  const { slotId } = validateSlotBooking(request.body);
  const appointment = await createBooking({
    patientId: request.user.id,
    createdBy: request.user.id,
    slotId,
  });
  const [safe] = await serializeAppointments([appointment]);
  response.status(201).json({ appointment: safe });
}

export async function getPatientAppointments(request, response) {
  const appointments = await Appointment.find({ patientId: request.user.id })
    .sort({ startsAt: -1 })
    .limit(200);
  response.json({ appointments: await serializeAppointments(appointments) });
}

export async function createAvailability(request, response) {
  const { doctorId, startsAt } = validateAvailabilityBody(request.body);
  const durationMs = APPOINTMENT_DURATION_MINUTES * 60_000;
  const minuteOfDay = clinicMinuteOfDay(startsAt);
  if (startsAt <= new Date()) {
    throw new HttpError(400, "Availability must be in the future.");
  }
  if (minuteOfDay % APPOINTMENT_DURATION_MINUTES !== 0) {
    throw new HttpError(400, `Start time must align to ${APPOINTMENT_DURATION_MINUTES}-minute slots.`);
  }
  const doctor = await User.findOne({ _id: doctorId, role: "Doctor" }).select("_id");
  if (!doctor) throw new HttpError(404, "Doctor not found.");

  const slot = {
    doctorId,
    startsAt,
    endsAt: new Date(startsAt.getTime() + durationMs),
    clinicDate: clinicDateFor(startsAt),
  };
  await ensureAppointmentIndexes();
  try {
    const created = await Availability.create(slot);
    await created.populate({ path: "doctorId", select: "name specialization" });
    response.status(201).json({ slot: safeSlot(created) });
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, "Availability already exists for that Doctor and time.");
    }
    throw error;
  }
}

export async function removeAvailability(request, response) {
  const slotId = validateAppointmentId(request.params.slotId);
  const slot = await Availability.findById(slotId);
  if (!slot) throw new HttpError(404, "Availability slot not found.");
  const booked = await Appointment.exists({ slotId, active: true });
  if (booked) throw new HttpError(409, "A booked availability slot cannot be removed.");
  const removed = await Availability.findOneAndDelete({ _id: slotId, isOpen: true });
  if (!removed) {
    if (!await Availability.exists({ _id: slotId })) {
      throw new HttpError(404, "Availability slot not found.");
    }
    throw new HttpError(409, "That availability slot is being booked and cannot be removed.");
  }
  response.status(204).end();
}

async function reopenSlot(slotId) {
  const result = await Availability.updateOne(
    { _id: slotId },
    { $set: { isOpen: true } },
  );
  if (result.matchedCount !== 1) {
    throw new Error("The appointment availability slot is missing.");
  }
}

export async function listReceptionistAppointments(request, response) {
  const clinicDate = validateDateQuery(request.query.date) || currentClinicDate();
  const appointments = await Appointment.find({ clinicDate })
    .sort({ startsAt: 1, tokenNumber: 1 })
    .limit(500);
  response.json({ appointments: await serializeAppointments(appointments) });
}

export async function createReceptionistAppointment(request, response) {
  const { patientId, slotId } = validateSlotBooking(request.body, ["patientId", "slotId"]);
  const patient = await User.findOne({ _id: patientId, role: "Patient" }).select("_id");
  if (!patient) throw new HttpError(404, "Patient not found.");
  const appointment = await createBooking({
    patientId,
    createdBy: request.user.id,
    slotId,
  });
  const [safe] = await serializeAppointments([appointment]);
  response.status(201).json({ appointment: safe });
}

export async function updateReceptionistAppointmentStatus(request, response) {
  const appointmentId = validateAppointmentId(request.params.appointmentId);
  const status = validateStatusBody(request.body, ["Checked In", "Cancelled"]);
  const permittedFrom = status === "Checked In" ? ["Booked"] : ["Booked", "Checked In"];
  const appointment = await Appointment.findOneAndUpdate(
    { _id: appointmentId, status: { $in: permittedFrom }, active: true },
    { $set: { status, active: status !== "Cancelled" } },
    { new: true, runValidators: true },
  );
  if (!appointment) {
    const exists = await Appointment.exists({ _id: appointmentId });
    throw new HttpError(exists ? 409 : 404, exists
      ? "The appointment cannot transition to that status."
      : "Appointment not found.");
  }
  if (status === "Cancelled") await reopenSlot(appointment.slotId);
  const [safe] = await serializeAppointments([appointment]);
  response.json({ appointment: safe });
}

export async function listDoctorAppointments(request, response) {
  const clinicDate = validateDateQuery(request.query.date) || currentClinicDate();
  const appointments = await Appointment.find({
    doctorId: request.user.id,
    clinicDate,
  })
    .sort({ startsAt: 1, tokenNumber: 1 })
    .limit(500);
  response.json({ appointments: await serializeAppointments(appointments) });
}

export async function updateDoctorAppointmentStatus(request, response) {
  const appointmentId = validateAppointmentId(request.params.appointmentId);
  const status = validateStatusBody(request.body, ["In Progress", "Completed"]);
  const permittedFrom = status === "In Progress" ? ["Booked", "Checked In"] : ["In Progress"];
  const appointment = await Appointment.findOneAndUpdate(
    {
      _id: appointmentId,
      doctorId: request.user.id,
      status: { $in: permittedFrom },
      active: true,
    },
    { $set: { status, active: status !== "Completed" } },
    { new: true, runValidators: true },
  );
  if (!appointment) {
    const exists = await Appointment.exists({ _id: appointmentId });
    throw new HttpError(exists ? 409 : 404, exists
      ? "The appointment cannot be updated by this Doctor or transition to that status."
      : "Appointment not found.");
  }
  if (status === "Completed") await reopenSlot(appointment.slotId);
  const [safe] = await serializeAppointments([appointment]);
  response.json({ appointment: safe });
}
