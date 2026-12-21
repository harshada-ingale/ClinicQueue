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
let receptionist;

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 60_000 },
  });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  await User.init();

  [doctor, otherDoctor, patient, receptionist] = await Promise.all([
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
    User.create({ name: "Patient User", email: "patient@example.com", password: "patient-password" }),
    User.create({
      name: "Receptionist User",
      email: "receptionist@example.com",
      password: "receptionist-password",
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
  return fetch(`${baseUrl}/api/doctors${path}`, {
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

test("doctor endpoints require authentication and deny Patient and Receptionist roles", async () => {
  const anonymous = await request("/me");
  assert.equal(anonymous.status, 401);

  for (const user of [patient, receptionist]) {
    const read = await request("/me", { user });
    assert.equal(read.status, 403);
    const update = await request("/me", {
      method: "PATCH",
      user,
      body: { name: "Unauthorized update" },
    });
    assert.equal(update.status, 403);
  }
});

test("Doctor profile API returns only the authenticated Doctor's safe profile", async () => {
  const response = await request("/me", { user: doctor });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    user: {
      id: doctor.id,
      name: "Doctor One",
      email: "doctor.one@example.com",
      role: "Doctor",
      specialization: "Cardiology",
    },
  });

  const otherResponse = await request("/me", { user: otherDoctor });
  assert.equal(otherResponse.status, 200);
  assert.equal((await otherResponse.json()).user.id, otherDoctor.id);
});

test("Doctor can update name and specialization on their own User record", async () => {
  const response = await request("/me", {
    method: "PATCH",
    user: doctor,
    body: { name: "  Dr. Updated  ", specialization: "  Internal Medicine  " },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    user: {
      id: doctor.id,
      name: "Dr. Updated",
      email: "doctor.one@example.com",
      role: "Doctor",
      specialization: "Internal Medicine",
    },
  });

  const storedDoctor = await User.findById(doctor.id);
  const storedOther = await User.findById(otherDoctor.id);
  assert.equal(storedDoctor.role, "Doctor");
  assert.equal(storedOther.name, "Doctor Two");
  assert.equal(storedOther.specialization, "Neurology");
  assert.equal(await User.countDocuments(), 4);
});

test("Doctor profile updates reject role, identity, password, operators, and invalid values", async () => {
  for (const body of [
    { role: "Patient" },
    { password: "changed-password" },
    { id: patient.id },
    { _id: patient.id },
    { $set: { role: "Patient" } },
    { name: "" },
    { specialization: " " },
    { specialization: "x".repeat(101) },
    {},
  ]) {
    const response = await request("/me", { method: "PATCH", user: doctor, body });
    assert.equal(response.status, 400);
  }

  const storedDoctor = await User.findById(doctor.id);
  assert.equal(storedDoctor.role, "Doctor");
  assert.equal(storedDoctor.password, undefined);
});

test("Doctor profile updates cannot modify another Doctor's record", async () => {
  const response = await request("/me", {
    method: "PATCH",
    user: doctor,
    body: { name: "Changed self only" },
  });
  assert.equal(response.status, 200);
  const other = await User.findById(otherDoctor.id);
  assert.equal(other.name, "Doctor Two");
  assert.equal(other.specialization, "Neurology");
});
