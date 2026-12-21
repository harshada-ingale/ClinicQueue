import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "clinicqueue-test-secret-0123456789-abcdef";
process.env.JWT_EXPIRES_IN = "900";
process.env.CLIENT_ORIGIN = "http://localhost:5173";

const [{ default: jwt }, { default: mongoose }, { MongoMemoryServer }, { default: User }, { default: app }, { COOKIE_NAME }] =
  await Promise.all([
    import("jsonwebtoken"),
    import("mongoose"),
    import("mongodb-memory-server"),
    import("../src/features/auth/user.model.js"),
    import("../src/app.js"),
    import("../src/features/auth/auth.controller.js"),
  ]);

let mongo;
let server;
let baseUrl;
let doctor;
let otherDoctor;
let patient;
let otherPatient;
let receptionist;

const clinicTimeZone = process.env.CLINIC_TIME_ZONE || "Asia/Kolkata";
const appointmentDurationMinutes = Number(process.env.APPOINTMENT_DURATION_MINUTES || 15);

function clinicDate(instant) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: clinicTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function alignedFutureInstant(dayOffset = 10) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + dayOffset);
  date.setUTCHours(0, 0, 0, 0);

  for (let minute = 0; minute < 24 * 60; minute += 1) {
    const candidate = new Date(date);
    candidate.setUTCMinutes(minute);
    const localParts = new Intl.DateTimeFormat("en", {
      timeZone: clinicTimeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(candidate);
    const local = Object.fromEntries(localParts.map(({ type, value }) => [type, value]));
    if ((Number(local.hour) * 60 + Number(local.minute)) % appointmentDurationMinutes === 0) {
      return candidate;
    }
  }
  throw new Error("Could not construct an aligned appointment test time.");
}

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 60_000 },
  });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  await User.init();

  [doctor, otherDoctor, patient, otherPatient, receptionist] = await Promise.all([
    User.create({
      name: "Doctor One",
      email: "doctor.one@example.com",
      password: "doctor-one-password",
      role: "Doctor",
      specialization: "Cardiology",
    }),
    User.create({
      name: "Doctor Two",
      email: "doctor.two@example.com",
      password: "doctor-two-password",
      role: "Doctor",
      specialization: "Neurology",
    }),
    User.create({ name: "Patient One", email: "patient.one@example.com", password: "patient-one-password" }),
    User.create({ name: "Patient Two", email: "patient.two@example.com", password: "patient-two-password" }),
    User.create({
      name: "Front Desk",
      email: "frontdesk@example.com",
      password: "frontdesk-password",
      role: "Receptionist",
    }),
  ]);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongo) {
    await mongo.stop();
  }
});

function authCookie(user) {
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: 60,
      issuer: "clinicqueue-api",
      audience: "clinicqueue-client",
    },
  );
  return `${COOKIE_NAME}=${token}`;
}

function request(path, { method = "GET", user, body } = {}) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(user ? { cookie: authCookie(user) } : {}),
      ...(body ? {
        "content-type": "application/json",
        origin: process.env.CLIENT_ORIGIN,
      } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function publishSlot(startsAt = alignedFutureInstant()) {
  const response = await request("/api/receptionists/availability", {
    method: "POST",
    user: receptionist,
    body: { doctorId: doctor.id, startsAt: startsAt.toISOString() },
  });
  assert.equal(response.status, 201);
  return (await response.json()).slot;
}

test("appointment and availability endpoints enforce authentication and roles", async () => {
  assert.equal((await request("/api/appointments/doctors")).status, 401);
  assert.equal((await request("/api/appointments/availability?doctorId=bad&date=2026-12-30", {
    user: receptionist,
  })).status, 403);
  assert.equal((await request("/api/appointments", {
    method: "POST",
    user: doctor,
    body: { slotId: new mongoose.Types.ObjectId().toString() },
  })).status, 403);
  assert.equal((await request("/api/receptionists/availability", {
    method: "POST",
    user: patient,
    body: { doctorId: doctor.id, startsAt: alignedFutureInstant().toISOString() },
  })).status, 403);
  assert.equal((await request("/api/doctors/appointments", { user: receptionist })).status, 403);
});

test("Patient doctor discovery exposes only safe Doctor profiles", async () => {
  const response = await request("/api/appointments/doctors", { user: patient });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(result.doctors, [
    { id: doctor.id, name: "Doctor One", specialization: "Cardiology" },
    { id: otherDoctor.id, name: "Doctor Two", specialization: "Neurology" },
  ]);
  assert.ok(result.doctors.every((record) => !("password" in record)));
});

test("Receptionist validates and publishes future aligned slots", async () => {
  for (const body of [
    { doctorId: doctor.id, startsAt: "not-a-date" },
    { doctorId: doctor.id, startsAt: alignedFutureInstant().toISOString(), role: "Doctor" },
    { doctorId: "bad", startsAt: alignedFutureInstant().toISOString() },
  ]) {
    assert.equal((await request("/api/receptionists/availability", {
      method: "POST",
      user: receptionist,
      body,
    })).status, 400);
  }

  const slot = await publishSlot();
  assert.equal(slot.doctor.id, doctor.id);
  assert.equal(slot.doctor.name, "Doctor One");
  assert.equal("password" in slot.doctor, false);

  const duplicate = await request("/api/receptionists/availability", {
    method: "POST",
    user: receptionist,
    body: { doctorId: doctor.id, startsAt: slot.startsAt },
  });
  assert.equal(duplicate.status, 409);

  const available = await request(
    `/api/appointments/availability?doctorId=${doctor.id}&date=${clinicDate(new Date(slot.startsAt))}`,
    { user: patient },
  );
  assert.equal(available.status, 200);
  assert.deepEqual((await available.json()).slots.map(({ id }) => id), [slot.id]);
  const dates = await request(`/api/appointments/availability/dates?doctorId=${doctor.id}`, {
    user: patient,
  });
  assert.deepEqual(await dates.json(), { dates: [clinicDate(new Date(slot.startsAt))] });
});

test("concurrent Patient bookings cannot double-book a Doctor slot", async () => {
  const slot = await publishSlot(alignedFutureInstant(11));
  const responses = await Promise.all([
    request("/api/appointments", {
      method: "POST",
      user: patient,
      body: { slotId: slot.id },
    }),
    request("/api/appointments", {
      method: "POST",
      user: otherPatient,
      body: { slotId: slot.id },
    }),
  ]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);

  const accepted = responses.find(({ status }) => status === 201);
  const { appointment } = await accepted.json();
  assert.equal(appointment.doctor.id, doctor.id);
  assert.ok([patient.id, otherPatient.id].includes(appointment.patient.id));
  assert.equal(appointment.tokenNumber, 1);
  assert.equal(appointment.queuePosition, 1);
  assert.equal(appointment.estimatedWaitMinutes, 0);
  assert.equal(appointment.status, "Booked");
  assert.equal("password" in appointment.patient, false);

  const own = await request("/api/patients/me/appointments", {
    user: appointment.patient.id === patient.id ? patient : otherPatient,
  });
  assert.equal(own.status, 200);
  assert.equal((await own.json()).appointments.length, 1);
  const otherOwn = await request("/api/patients/me/appointments", {
    user: appointment.patient.id === patient.id ? otherPatient : patient,
  });
  assert.deepEqual(await otherOwn.json(), { appointments: [] });

  const noLongerAvailable = await request(
    `/api/appointments/availability?doctorId=${doctor.id}&date=${appointment.clinicDate}`,
    { user: patient },
  );
  assert.deepEqual(await noLongerAvailable.json(), { slots: [] });
});

test("token allocation is unique for concurrent bookings and resets on the clinic day", async () => {
  const firstStartsAt = alignedFutureInstant(12);
  const secondStartsAt = new Date(
    new Date(firstStartsAt).getTime() + appointmentDurationMinutes * 60_000,
  );
  const firstSlot = await publishSlot(firstStartsAt);
  const secondSlot = await publishSlot(secondStartsAt);

  const sameDayBookings = await Promise.all([
    request("/api/appointments", {
      method: "POST",
      user: patient,
      body: { slotId: firstSlot.id },
    }),
    request("/api/appointments", {
      method: "POST",
      user: otherPatient,
      body: { slotId: secondSlot.id },
    }),
  ]);
  assert.deepEqual(sameDayBookings.map(({ status }) => status), [201, 201]);
  const sameDayAppointments = await Promise.all(sameDayBookings.map(async (response) => (
    (await response.json()).appointment
  )));
  assert.deepEqual(
    sameDayAppointments.map(({ tokenNumber }) => tokenNumber).sort((a, b) => a - b),
    [1, 2],
  );
  assert.deepEqual(
    sameDayAppointments
      .map(({ queuePosition, estimatedWaitMinutes }) => [queuePosition, estimatedWaitMinutes])
      .sort((left, right) => left[0] - right[0]),
    [[1, 0], [2, appointmentDurationMinutes]],
  );

  const nextDaySlot = await publishSlot(alignedFutureInstant(13));
  const nextDayBooking = await request("/api/appointments", {
    method: "POST",
    user: patient,
    body: { slotId: nextDaySlot.id },
  });
  assert.equal(nextDayBooking.status, 201);
  assert.equal((await nextDayBooking.json()).appointment.tokenNumber, 1);
});

test("Receptionist and Doctor status workflows enforce ownership and valid transitions", async () => {
  const slot = await publishSlot(alignedFutureInstant(14));
  const bookedResponse = await request("/api/receptionists/appointments", {
    method: "POST",
    user: receptionist,
    body: { patientId: patient.id, slotId: slot.id },
  });
  assert.equal(bookedResponse.status, 201);
  const { appointment: booked } = await bookedResponse.json();
  assert.equal((await request(`/api/receptionists/availability/${slot.id}`, {
    method: "DELETE",
    user: receptionist,
  })).status, 409);

  assert.equal((await request(`/api/doctors/appointments?date=${booked.clinicDate}`, {
    user: doctor,
  })).status, 200);
  const otherDoctorUpdate = await request(
    `/api/doctors/appointments/${booked.id}/status`,
    { method: "PATCH", user: otherDoctor, body: { status: "In Progress" } },
  );
  assert.equal(otherDoctorUpdate.status, 409);

  const checkedIn = await request(
    `/api/receptionists/appointments/${booked.id}/status`,
    { method: "PATCH", user: receptionist, body: { status: "Checked In" } },
  );
  assert.equal(checkedIn.status, 200);
  assert.equal((await checkedIn.json()).appointment.status, "Checked In");
  assert.equal((await request(
    `/api/receptionists/appointments/${booked.id}/status`,
    { method: "PATCH", user: receptionist, body: { status: "Completed" } },
  )).status, 400);

  const inProgress = await request(
    `/api/doctors/appointments/${booked.id}/status`,
    { method: "PATCH", user: doctor, body: { status: "In Progress" } },
  );
  assert.equal(inProgress.status, 200);
  const completed = await request(
    `/api/doctors/appointments/${booked.id}/status`,
    { method: "PATCH", user: doctor, body: { status: "Completed" } },
  );
  assert.equal(completed.status, 200);
  assert.equal((await completed.json()).appointment.status, "Completed");
});

test("invalid booking, dates, and appointment identifiers are rejected", async () => {
  assert.equal((await request("/api/appointments", {
    method: "POST",
    user: patient,
    body: { slotId: "invalid" },
  })).status, 400);
  assert.equal((await request(`/api/appointments/availability?doctorId=${doctor.id}&date=2026-02-30`, {
    user: patient,
  })).status, 400);
  assert.equal((await request("/api/doctors/appointments?date=tomorrow", {
    user: doctor,
  })).status, 400);
  assert.equal((await request("/api/doctors/appointments/not-an-id/status", {
    method: "PATCH",
    user: doctor,
    body: { status: "Completed" },
  })).status, 400);
});

test("Receptionist cancellation releases a future slot and keeps cancelled history", async () => {
  const slot = await publishSlot(alignedFutureInstant(16));
  const created = await request("/api/receptionists/appointments", {
    method: "POST",
    user: receptionist,
    body: { patientId: patient.id, slotId: slot.id },
  });
  const { appointment } = await created.json();

  const cancelled = await request(
    `/api/receptionists/appointments/${appointment.id}/status`,
    { method: "PATCH", user: receptionist, body: { status: "Cancelled" } },
  );
  assert.equal(cancelled.status, 200);
  assert.equal((await cancelled.json()).appointment.status, "Cancelled");
  const available = await request(
    `/api/appointments/availability?doctorId=${doctor.id}&date=${appointment.clinicDate}`,
    { user: patient },
  );
  assert.ok((await available.json()).slots.some(({ id }) => id === slot.id));
});
