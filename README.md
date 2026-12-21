# ClinicQueue – Smart Clinic & Doctor Appointment Queue Management System

## 1. Project Overview

ClinicQueue is a MERN-stack web application designed to simplify clinic appointment booking and daily patient queue management.

It provides separate role-based portals for Patients, Doctors, and Receptionists. Patients can discover Doctors, view available appointment slots, book appointments, and track their queue tokens. Receptionists manage Doctor availability and patient appointments, while Doctors manage their daily schedules and update visit statuses.

## 2. Problem Statement

Traditional clinic appointment systems often depend on manual registration, paper-based queues, and in-person coordination. This can cause long waiting times, scheduling conflicts, duplicate bookings, and difficulty tracking appointment status.

ClinicQueue aims to improve this process through centralized appointment scheduling, automated token allocation, role-based access, and digital queue tracking.

## 3. Key Features

- Secure registration and login.
- Role-based access for Patient, Doctor, and Receptionist.
- Patient profile management and appointment history.
- Doctor profile and daily appointment management.
- Receptionist patient registration and search.
- Doctor availability and appointment slot management.
- Online appointment booking.
- Automatic daily token allocation.
- Queue position and estimated waiting time.
- Double-booking prevention.
- Appointment status tracking: Booked, Checked In, In Progress, Completed, and Cancelled.
- Protected APIs and secure authentication cookies.

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, HttpOnly Cookies, bcrypt |
| Development Tools | VS Code, Git, GitHub, npm |
| Testing | Node.js Test Runner, MongoDB Memory Server |
| Build Tool | Vite |

## 5. System Architecture

ClinicQueue follows a three-layer MERN architecture:

1. **Frontend:** React dashboards and user interfaces.
2. **Backend:** Express.js REST APIs, authentication, authorization, and business logic.
3. **Database:** MongoDB stores users, availability, appointments, and daily token records.

Frontend requests communicate with the backend APIs, which validate user permissions and interact with MongoDB.

## 6. User Roles

### Patient
- Register and log in.
- View available Doctors.
- Search available appointment dates and slots.
- Book appointments.
- View appointment history, tokens, and queue information.

### Doctor
- Log in securely.
- View daily appointments.
- Start patient visits.
- Mark visits as completed.

### Receptionist
- Log in securely.
- Register and search Patients.
- Publish Doctor availability.
- Book appointments for Patients.
- View daily appointment schedules.
- Check in Patients.

## 7. Appointment and Queue Management

- Receptionists publish available appointment slots.
- Patients select an available Doctor and slot.
- The system prevents concurrent double bookings.
- Each Doctor receives a daily sequential token number.
- Queue position is calculated from active appointments.
- Estimated waiting time is calculated using the configured appointment duration.

Default appointment duration: 15 minutes.

Default clinic timezone: Asia/Kolkata.

## 8. Installation and Setup

### Requirements
- Node.js 18.11 or newer.
- npm.
- MongoDB local installation or MongoDB Atlas account.

### Install dependencies

```powershell
npm --prefix client install
npm --prefix server install
```

### Configure environment

Copy `server/.env.example` to `server/.env` and configure the required environment variables.

| Variable | Purpose |
|---|---|
| PORT | Backend server port |
| MONGODB_URI | MongoDB connection string |
| JWT_SECRET | Private JWT signing secret |
| JWT_EXPIRES_IN | JWT lifetime |
| CLIENT_ORIGIN | Allowed frontend origin |
| CLINIC_TIME_ZONE | Clinic timezone |
| APPOINTMENT_DURATION_MINUTES | Appointment duration |

Never commit `.env` or expose database credentials and signing secrets.

### Run backend

```powershell
npm --prefix server run dev
```

### Run frontend

Open another terminal:

```powershell
npm --prefix client run dev
```

Open the application at:

http://localhost:5173

Backend API:

http://localhost:5000

## 9. Testing and Verification

Run backend tests:

```powershell
npm --prefix server test
```

Run backend checks:

```powershell
npm --prefix server run check
```

Build the frontend:

```powershell
npm --prefix client run build
```

### Latest verification results

- Backend automated tests: 30 passed, 0 failed.
- Frontend production build: Successful.
- Frontend modules transformed: 45.
- Git whitespace check: Passed.
- Manual appointment booking and Doctor visit workflow: Verified.
- Double-booking availability protection: Verified.

## 10. Screenshots and Demo

Add screenshots of the following application pages:

1. Login and registration.
2. Patient dashboard.
3. Doctor dashboard.
4. Receptionist dashboard.
5. Appointment booking.
6. Appointment confirmation and token.
7. Doctor appointment status management.

Screenshots can be stored in a `docs/screenshots/` folder and linked here.

## 11. Future Enhancements

- Patient-facing appointment cancellation.
- Cancellation controls in the Receptionist dashboard.
- Password reset and email verification.
- Email and SMS appointment reminders.
- Recurring Doctor availability schedules.
- Online payment integration.
- Administrator dashboard and analytics.
- Real-time queue updates.

## 12. Repository

GitHub: https://github.com/harshada-ingale/ClinicQueue

---

**Project:** ClinicQueue  
**Type:** MERN Stack Web Application  
**Purpose:** Smart Clinic Appointment and Queue Management

## Screenshots

### Login
![Login](docs/screenshots/login.png)

### Patient Appointment Confirmation
![Patient Booking](docs/screenshots/patient-booking-confirmation.png)

### Patient Appointment History
![Patient History](docs/screenshots/patient-appointment-history.png)

### Doctor Appointments
![Doctor Appointments](docs/screenshots/doctor-appointments.png)

### Doctor Dashboard
![Doctor Dashboard](docs/screenshots/doctor-dashboard-empty.png)

### Receptionist Patient Management
![Receptionist Patients](docs/screenshots/receptionist-patient-management.png)

### Receptionist Availability
![Receptionist Availability](docs/screenshots/receptionist-availability.png)