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
let receptionist;
let patient;
let doctor;

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 60_000 },
  });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  await User.init();

  [receptionist, patient, doctor] = await Promise.all([
    User.create({
      name: "Front Desk",
      email: "frontdesk@example.com",
      password: "frontdesk-password",
      role: "Receptionist",
    }),
    User.create({ name: "Patient Example", email: "patient@example.com", password: "patient-password" }),
    User.create({
      name: "Doctor Example",
      email: "doctor@example.com",
      password: "doctor-password",
      role: "Doctor",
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
  return fetch(`${baseUrl}/api/receptionists${path}`, {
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

test("patient management APIs require Receptionist role", async () => {
  assert.equal((await request("/patients")).status, 401);

  for (const user of [patient, doctor]) {
    assert.equal((await request("/patients", { user })).status, 403);
    assert.equal((await request("/patients", {
      method: "POST",
      user,
      body: { name: "New Patient", email: "new@example.com", password: "a-secure-password" },
    })).status, 403);
  }
});

test("Receptionist can list only safe Patient records and search by name or email", async () => {
  const list = await request("/patients", { user: receptionist });
  assert.equal(list.status, 200);
  const result = await list.json();
  assert.equal(result.patients.length, 1);
  assert.deepEqual(result.patients[0], {
    id: patient.id,
    name: "Patient Example",
    email: "patient@example.com",
    role: "Patient",
    createdAt: result.patients[0].createdAt,
  });
  assert.equal(Number.isNaN(Date.parse(result.patients[0].createdAt)), false);
  assert.equal("password" in result.patients[0], false);

  const byName = await request("/patients?search=PATIENT", { user: receptionist });
  assert.equal((await byName.json()).patients.length, 1);
  const byEmail = await request("/patients?search=example.com", { user: receptionist });
  assert.equal((await byEmail.json()).patients.length, 1);
  const noMatch = await request("/patients?search=not-found", { user: receptionist });
  assert.deepEqual(await noMatch.json(), { patients: [] });
  const invalidSearch = await request(`/patients?search=${"x".repeat(101)}`, { user: receptionist });
  assert.equal(invalidSearch.status, 400);
});

test("Receptionist can discover safe Doctor records for availability management", async () => {
  const response = await request("/doctors", { user: receptionist });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    doctors: [{ id: doctor.id, name: "Doctor Example", specialization: "" }],
  });
  assert.equal((await request("/doctors", { user: patient })).status, 403);
});

test("Receptionist registration validates input, normalizes email, and always creates a Patient", async () => {
  const invalid = await request("/patients", {
    method: "POST",
    user: receptionist,
    body: { name: "", email: "bad", password: "short" },
  });
  assert.equal(invalid.status, 400);

  const response = await request("/patients", {
    method: "POST",
    user: receptionist,
    body: {
      name: "  New Patient ",
      email: " New.Patient@Example.com ",
      password: "a-secure-patient-password",
    },
  });
  assert.equal(response.status, 201);
  const { patient: created } = await response.json();
  assert.equal(created.name, "New Patient");
  assert.equal(created.email, "new.patient@example.com");
  assert.equal(created.role, "Patient");
  assert.equal("password" in created, false);

  const stored = await User.findById(created.id).select("+password");
  assert.notEqual(stored.password, "a-secure-patient-password");
  assert.equal(await stored.comparePassword("a-secure-patient-password"), true);
  assert.equal(await User.countDocuments(), 4);
});

test("Receptionist registration rejects protected fields and duplicate emails without leaking hashes", async () => {
  for (const body of [
    { name: "Patient", email: "p2@example.com", password: "a-secure-password", _id: patient.id },
    { name: "Patient", email: "p2@example.com", password: "a-secure-password", $set: { role: "Doctor" } },
    { name: "Patient", email: "p2@example.com", password: "a-secure-password", role: "Receptionist" },
    { name: "Patient", email: "p2@example.com", password: "a-secure-password", passwordHash: "plaintext" },
  ]) {
    assert.equal((await request("/patients", { method: "POST", user: receptionist, body })).status, 400);
  }

  const duplicate = await request("/patients", {
    method: "POST",
    user: receptionist,
    body: { name: "Duplicate", email: "patient@example.com", password: "a-secure-password" },
  });
  assert.equal(duplicate.status, 409);

  const safeList = await request("/patients", { user: receptionist });
  const safeRecords = await safeList.json();
  assert.ok(safeRecords.patients.every((record) => !("password" in record)));
  assert.ok(safeRecords.patients.every((record) => !("passwordHash" in record)));
});
