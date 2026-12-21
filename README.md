# ClinicQueue

ClinicQueue is a MERN-stack application for Patients, Doctors, and Receptionists.
It provides role-based authentication, patient and staff portals, appointment
booking, and daily doctor queues.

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
| `CLINIC_TIME_ZONE` | IANA timezone used for clinic days and queue tokens | `Asia/Kolkata` |
| `APPOINTMENT_DURATION_MINUTES` | Appointment duration and wait estimate unit (divisor of 60 from 5–60) | `15` |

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

## Patient and Doctor portals

Patient accounts use the protected `/patient` dashboard and `/api/patients`
endpoints. Doctor accounts use the protected `/doctor` dashboard and these
Doctor-only endpoints:

| Method and path | Purpose |
| --- | --- |
| `GET /api/doctors/me` | Return the authenticated Doctor's safe profile |
| `PATCH /api/doctors/me` | Update the authenticated Doctor's `name` and `specialization` |

Doctor endpoints require the signed authentication cookie and a stored `Doctor`
role. Profile operations are scoped to the signed-in user's existing account;
role, user ID, email, and password cannot be changed through the Doctor profile
API. `specialization` is an optional profile field on the shared User record.
Doctor and Receptionist accounts are provisioned through a trusted process;
public registration remains Patient-only.

The Doctor dashboard shows appointments by clinic date. Doctors can move a
Booked or Checked In appointment to In Progress, then mark an In Progress
appointment Completed. Doctors cannot modify appointments assigned to another
Doctor.

## Receptionist portal

Receptionists use the protected `/receptionist` dashboard to search registered
patients and create Patient accounts. These APIs require an authenticated user
whose stored role is `Receptionist`:

| Method and path | Purpose |
| --- | --- |
| `GET /api/receptionists/patients?search=...` | Search Patient names and email addresses, or list the latest 100 Patients |
| `POST /api/receptionists/patients` | Register a Patient with `name`, `email`, and `password` |

Patient-list results include only each Patient's id, name, email, role, and
registration timestamp; passwords and password hashes are never returned.
Patient registration normalizes email, validates credentials using the same
rules as public signup, and assigns the `Patient` role on the server. The
Receptionist UI and API do not allow role assignment or updates. Public
registration remains Patient-only, and Doctor/Receptionist accounts require
trusted out-of-band provisioning.

## Appointments and queue management

Appointment APIs require the signed authentication cookie and the role shown
below. All timestamps sent to or returned from the API are ISO 8601 UTC
instants. `date` query parameters use the clinic-local `YYYY-MM-DD` date.
Receptionists publish each Doctor's bookable slots explicitly; each slot lasts
`APPOINTMENT_DURATION_MINUTES` (15 minutes by default). Slot start times must
align with this duration in the configured clinic timezone. Patients can only
book future slots published by a Receptionist.

| Method and path | Role | Purpose |
| --- | --- | --- |
| `GET /api/appointments/doctors` | Patient | List Doctors' names and specializations |
| `GET /api/appointments/availability/dates?doctorId=...` | Patient | List dates with open future slots |
| `GET /api/appointments/availability?doctorId=...&date=YYYY-MM-DD` | Patient | List open slots for a Doctor and clinic date |
| `POST /api/appointments` | Patient | Book own appointment with `{ "slotId": "..." }` |
| `GET /api/patients/me/appointments` | Patient | List only the signed-in Patient's appointments |
| `GET /api/doctors/appointments?date=YYYY-MM-DD` | Doctor | List the signed-in Doctor's daily appointments |
| `PATCH /api/doctors/appointments/:appointmentId/status` | Doctor | Set status to `In Progress` or `Completed` |
| `GET /api/receptionists/doctors` | Receptionist | List safe Doctor details for schedule management |
| `POST /api/receptionists/availability` | Receptionist | Publish a slot with `{ "doctorId": "...", "startsAt": "..." }` |
| `GET /api/receptionists/availability?doctorId=...&date=YYYY-MM-DD` | Receptionist | List open slots for schedule and booking controls |
| `DELETE /api/receptionists/availability/:slotId` | Receptionist | Remove an open, unbooked slot |
| `GET /api/receptionists/appointments?date=YYYY-MM-DD` | Receptionist | List appointments for the clinic date (defaults to today) |
| `POST /api/receptionists/appointments` | Receptionist | Book a slot for `{ "patientId": "...", "slotId": "..." }` |
| `PATCH /api/receptionists/appointments/:appointmentId/status` | Receptionist | Check in a Booked appointment or cancel a Booked/Checked In appointment |

Appointments transition through `Booked`, `Checked In`, `In Progress`,
`Completed`, and `Cancelled`. Receptionists can check in and cancel; Doctors
can start and complete visits. Completed and Cancelled records remain in
history. Cancellation or completion releases the slot. The database enforces a
unique Doctor/start-time slot and only one active appointment per slot; a slot
being booked concurrently returns HTTP 409 to other requests.

Each Doctor receives a daily, one-based token sequence keyed to the clinic
date. Atomic counter updates and unique database indexes prevent duplicate
tokens under concurrent bookings. Patient and staff appointment responses
include safe names, status, token, active queue position, and an estimated wait
in minutes. The estimate is `(active queue position - 1) ×
APPOINTMENT_DURATION_MINUTES`; Completed and Cancelled appointments have no
active queue position. Passwords and hashes are excluded from all appointment
and availability responses. Patients only receive their own appointment
history; Doctors only receive their own schedule.

## Checks

Run the backend authentication, Patient, Doctor, Receptionist, and appointment
API tests and syntax checks, and build the frontend:

```powershell
npm --prefix server test
npm --prefix server run check
npm --prefix client run build
```

Backend API tests use disposable in-memory MongoDB instances, isolated from any
local or Atlas database.

## Not included yet

This project does not include password reset, email verification, refresh-token
flows, staff self-registration, recurring availability schedules, payments,
notifications, or administrator tooling.
