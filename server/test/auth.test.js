import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "clinicqueue-test-secret-0123456789-abcdef";
process.env.JWT_EXPIRES_IN = "900";
process.env.CLIENT_ORIGIN = "http://localhost:5173";

const [{ default: express }, { default: cookieParser }, { default: jwt }, { default: mongoose }, { MongoMemoryServer }, { default: User }, { default: app }, { authenticate }, { authorizeRole }, { COOKIE_NAME }] =
  await Promise.all([
    import("express"),
    import("cookie-parser"),
    import("jsonwebtoken"),
    import("mongoose"),
    import("mongodb-memory-server"),
    import("../src/features/auth/user.model.js"),
    import("../src/app.js"),
    import("../src/middleware/authenticate.js"),
    import("../src/middleware/authorizeRole.js"),
    import("../src/features/auth/auth.controller.js"),
  ]);

let mongo;
let server;
let baseUrl;
let roleTestServer;
let roleTestUrl;

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { launchTimeout: 60_000 },
  });
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const roleApp = express();
  roleApp.use(cookieParser());
  roleApp.get("/staff", authenticate, authorizeRole("Doctor", "Receptionist"), (_request, response) => {
    response.json({ allowed: true });
  });
  roleTestServer = roleApp.listen(0);
  await new Promise((resolve) => roleTestServer.once("listening", resolve));
  roleTestUrl = `http://127.0.0.1:${roleTestServer.address().port}`;
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (roleTestServer?.listening) {
    await new Promise((resolve) => roleTestServer.close(resolve));
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongo) {
    await mongo.stop();
  }
});

async function post(path, body, cookie) {
  return fetch(`${baseUrl}/api/auth/${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: process.env.CLIENT_ORIGIN,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

function cookieFrom(response) {
  return response.headers.get("set-cookie")?.split(";")[0];
}

test("registration validates input, forces Patient role, hashes password, and issues a secure cookie", async () => {
  const invalid = await post("register", { name: "", email: "bad", password: "short" });
  assert.equal(invalid.status, 400);

  const response = await post("register", {
    name: "  Alex Patient ",
    email: "  Alex@example.com ",
    password: "a-secure-password",
    role: "Doctor",
  });
  assert.equal(response.status, 201);
  const { user } = await response.json();
  assert.equal(user.name, "Alex Patient");
  assert.equal(user.email, "alex@example.com");
  assert.equal(user.role, "Patient");
  assert.equal("password" in user, false);

  const cookie = cookieFrom(response);
  assert.match(cookie, /^clinicqueue_token=/);
  assert.match(response.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(response.headers.get("set-cookie"), /SameSite=Strict/i);
  assert.doesNotMatch(response.headers.get("set-cookie"), /Secure/i);

  const stored = await User.findById(user.id).select("+password");
  assert.notEqual(stored.password, "a-secure-password");
  assert.equal(await stored.comparePassword("a-secure-password"), true);
});

test("duplicate email returns conflict without exposing internals", async () => {
  const response = await post("register", {
    name: "Alex Patient",
    email: "alex@example.com",
    password: "a-secure-password",
  });
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), {
    error: { message: "An account with that email already exists." },
  });
});

test("login uses generic credential errors and /me returns only safe current-user fields", async () => {
  const wrongPassword = await post("login", {
    email: "alex@example.com",
    password: "incorrect-password",
  });
  assert.equal(wrongPassword.status, 401);
  assert.deepEqual(await wrongPassword.json(), {
    error: { message: "Invalid email or password." },
  });

  const response = await post("login", {
    email: "ALEX@example.com",
    password: "a-secure-password",
  });
  assert.equal(response.status, 200);
  const cookie = cookieFrom(response);
  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.deepEqual(await me.json(), {
    user: {
      id: (await User.findOne({ email: "alex@example.com" })).id,
      name: "Alex Patient",
      email: "alex@example.com",
      role: "Patient",
    },
  });
});

test("missing and invalid JWT cookies are rejected", async () => {
  const missing = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(missing.status, 401);

  const invalid = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { cookie: `${COOKIE_NAME}=invalid.token.value` },
  });
  assert.equal(invalid.status, 401);
});

test("logout clears the HttpOnly cookie and rejects cross-origin mutations", async () => {
  const loggedOut = await post("logout", {});
  assert.equal(loggedOut.status, 204);
  const clearedCookie = loggedOut.headers.get("set-cookie");
  assert.match(clearedCookie, /^clinicqueue_token=;/);
  assert.match(clearedCookie, /Expires=Thu, 01 Jan 1970/i);
  assert.match(clearedCookie, /HttpOnly/i);
  assert.match(clearedCookie, /SameSite=Strict/i);

  const crossOrigin = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://attacker.example",
    },
    body: JSON.stringify({ email: "alex@example.com", password: "a-secure-password" }),
  });
  assert.equal(crossOrigin.status, 403);
});

test("role middleware uses the stored role and rejects Patient access to staff resources", async () => {
  const patient = await User.findOne({ email: "alex@example.com" });
  const token = jwt.sign(
    { sub: patient.id, role: "Doctor" },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: 60, issuer: "clinicqueue-api", audience: "clinicqueue-client" },
  );
  const response = await fetch(`${roleTestUrl}/staff`, {
    headers: { cookie: `${COOKIE_NAME}=${token}` },
  });
  assert.equal(response.status, 403);
});
