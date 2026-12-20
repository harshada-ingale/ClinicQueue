# ClinicQueue

ClinicQueue is a MERN-stack application for Patients, Doctors, and Receptionists.
The current project includes account authentication as a foundation; clinic
workflows such as appointments and queue management are not implemented yet.

## Requirements

- Node.js 18.11 or newer and npm
- MongoDB (local or hosted)

## Install

Install client dependencies:

```powershell
npm --prefix client install
```

Install server dependencies:

```powershell
npm --prefix server install
```

## Configure the server

Copy `server/.env.example` to `server/.env` and set values for your environment:

| Variable | Purpose | Example |
| --- | --- | --- |
| `PORT` | Express listening port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/clinicqueue` |
| `JWT_SECRET` | Private signing secret, at least 32 bytes | Generate a unique random secret; do not commit it |
| `JWT_EXPIRES_IN` | JWT lifetime in seconds (60–3600) | `900` |
| `CLIENT_ORIGIN` | Exact allowed browser origin | `http://localhost:5173` |

Never use a production database or real credentials in tests. Keep `.env` private.
The server fails to start if the JWT secret, token lifetime, or client origin is
missing or invalid.

## Run locally

Start the API in one terminal:

```powershell
npm --prefix server run dev
```

Start Vite in another terminal:

```powershell
npm --prefix client run dev
```

The Vite development server proxies `/api` requests to `http://localhost:5000`.
For a different API origin, set `VITE_API_BASE_URL` for the client and configure
the server's `CLIENT_ORIGIN` to the exact frontend origin.

## Authentication API

All endpoints are under `/api/auth`. Request bodies are JSON.

| Method and path | Purpose |
| --- | --- |
| `POST /api/auth/register` | Register a Patient with `name`, `email`, and `password` |
| `POST /api/auth/login` | Sign in with `email` and `password` |
| `POST /api/auth/logout` | Clear the authentication cookie |
| `GET /api/auth/me` | Return the authenticated user's safe profile |

Registration always assigns the `Patient` role on the server; any submitted role
is ignored. Doctor and Receptionist accounts must be provisioned through a
trusted process outside this public API. Passwords must be at least 12 characters
and no more than 72 UTF-8 bytes. Email addresses are normalized to lowercase.
Validation errors return HTTP 400, duplicate registration returns 409, invalid
credentials return a generic 401, missing/invalid authentication returns 401,
and disallowed roles return 403. Error responses use `{ "error": { "message":
"..." } }`.

Successful registration and login return `{ "user": { "id", "name", "email",
"role" } }` and set the signed JWT in an HttpOnly `clinicqueue_token` cookie.
The browser sends it automatically with credentialed requests; frontend code
does not read or store the token. Cookies use SameSite=Strict, are Secure in
production, and expire with the configured JWT lifetime. Mutating authentication
requests must come from the configured `CLIENT_ORIGIN`. Use HTTPS in production.

Role authorization middleware is available for future protected endpoints and
checks the user's stored role. No staff provisioning endpoint is exposed.

## Checks

Run the backend auth tests and syntax checks, and build the frontend:

```powershell
npm --prefix server test
npm --prefix server run check
npm --prefix client run build
```

The auth tests use a disposable in-memory MongoDB instance, isolated from any
local or Atlas database.

## Not included yet

This scaffold does not include password reset, email verification, refresh-token
flows, staff self-registration or an admin provisioning interface, appointments,
queue management, or other clinic workflows.
