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
let patient;
let otherPatient;
let doctor;

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 60_000 },
  });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  await User.init();

  [patient, otherPatient, doctor] = await Promise.all([
    User.create({ name: "Primary Patient", email: "primary@example.com", password: "primary-patient-password" }),
    User.create({ name: "Other Patient", email: "other@example.com", password: "other-patient-password" }),
    User.create({ name: "Doctor User", email: "doctor@example.com", password: "doctor-password", role: "Doctor" }),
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
  return fetch(`${baseUrl}/api/patients${path}`, {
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

test("patient profile endpoints require authentication and Patient role", async () => {
  const anonymous = await request("/me");
  assert.equal(anonymous.status, 401);

  const doctorProfile = await request("/me", { user: doctor });
  assert.equal(doctorProfile.status, 403);
  const doctorHistory = await request("/me/appointments", { user: doctor });
  assert.equal(doctorHistory.status, 403);
});

test("patients read only their own safe profile through /me", async () => {
  const response = await request("/me", { user: patient });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    user: {
      id: patient.id,
      name: "Primary Patient",
      email: "primary@example.com",
      role: "Patient",
    },
  });

  const otherResponse = await request("/me", { user: otherPatient });
  assert.equal(otherResponse.status, 200);
  assert.equal((await otherResponse.json()).user.id, otherPatient.id);
});

test("patients update only allowed profile fields on their own User record", async () => {
  const response = await request("/me", {
    method: "PATCH",
    user: patient,
    body: { name: "  Updated Patient  ", email: " UPDATED@example.com " },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    user: {
      id: patient.id,
      name: "Updated Patient",
      email: "updated@example.com",
      role: "Patient",
    },
  });

  const storedPatient = await User.findById(patient.id);
  const storedOther = await User.findById(otherPatient.id);
  assert.equal(storedPatient.name, "Updated Patient");
  assert.equal(storedPatient.role, "Patient");
  assert.equal(storedOther.name, "Other Patient");
  assert.equal(await User.countDocuments(), 3);
});

test("profile update rejects identity, role, password, Mongo operator, and invalid field changes", async () => {
  for (const body of [
    { role: "Doctor" },
    { password: "changed-password" },
    { userId: otherPatient.id },
    { _id: otherPatient.id },
    { $set: { role: "Doctor" } },
    { name: " " },
    { email: "not-an-email" },
    {},
  ]) {
    const response = await request("/me", { method: "PATCH", user: patient, body });
    assert.equal(response.status, 400);
  }

  const unchanged = await User.findById(patient.id);
  assert.equal(unchanged.role, "Patient");
  assert.equal(unchanged.password, undefined);
});

test("duplicate email returns conflict without modifying either patient's data", async () => {
  const response = await request("/me", {
    method: "PATCH",
    user: patient,
    body: { email: "other@example.com" },
  });
  assert.equal(response.status, 409);

  const storedPatient = await User.findById(patient.id);
  const storedOther = await User.findById(otherPatient.id);
  assert.equal(storedPatient.email, "updated@example.com");
  assert.equal(storedOther.email, "other@example.com");
});

test("appointment history is an authenticated patient-only integration placeholder", async () => {
  const response = await request("/me/appointments", { user: patient });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { appointments: [], available: false });
});
