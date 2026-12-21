# ClinicQueue – Smart Clinic & Doctor Appointment Queue Management System

## 1. Project Overview

ClinicQueue is a MERN-stack web application designed to simplify clinic appointment booking and daily patient queue management.

It provides separate role-based portals for Patients, Doctors, and Receptionists.

- Patients can discover Doctors, view available appointment slots, book appointments, and track their queue tokens.
- Receptionists can register and search patients, manage doctor availability, and create appointments.
- Doctors can view their daily appointments, start patient visits, and update visit statuses.

## 2. Problem Statement

Traditional clinic appointment systems often depend on manual registration, paper-based queues, and in-person coordination. This can cause long waiting times, scheduling conflicts, duplicate bookings, and difficulty tracking appointment status.

ClinicQueue aims to improve this process through centralized appointment scheduling, automated token allocation, role-based access, and digital queue tracking.

## 3. Key Features

### Authentication and Security
- Secure registration and login.
- Role-based access for Patient, Doctor, and Receptionist.
- Password hashing using bcrypt.
- JWT authentication using HttpOnly cookies.
- Protected backend APIs and role-based authorization.

### Patient Features
- Patient registration and login.
- View available Doctors.
- Search available appointment dates and slots.
- Book appointments.
- View appointment history.
- Track appointment tokens and queue information.

### Doctor Features
- Secure Doctor login.
- View daily appointments.
- View patient appointment information.
- Start patient visits.
- Mark visits as completed.

### Receptionist Features
- Secure Receptionist login.
- Register and search Patients.
- Publish Doctor availability.
- Create appointments for Patients.
- View daily appointment schedules.
- Check in Patients.

### Appointment and Queue Management
- Appointment slot availability.
- Automatic daily token allocation.
- Queue position calculation.
- Estimated waiting time.
- Prevention of concurrent double bookings.
- Appointment status tracking: Booked, Checked In, In Progress, Completed, and Cancelled.

**Note:** Patient-facing and Receptionist-facing cancellation controls are not currently implemented.

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, HttpOnly Cookies, bcrypt |
| Development Tools | VS Code, Code0, Git, GitHub, npm |
| Testing | Node.js Test Runner, MongoDB Memory Server |
| Build Tool | Vite |

## 5. System Architecture

ClinicQueue follows a three-layer MERN architecture.

1. **Frontend:** React dashboards and user interfaces.
2. **Backend:** Express.js REST APIs, authentication, authorization, validations, and business logic.
3. **Database:** MongoDB stores users, doctor availability, appointments, and token records.

### Application Flow

```text
          Patient / Doctor / Receptionist
                       |
                       v
               React Frontend
                       |
                       v
             Express.js REST APIs
                       |
              Authentication
              Authorization
              Validation
                       |
                       v
                 Mongoose
                       |
                       v
                   MongoDB
```

## 6. User Roles and Workflows

### Patient
1. Register or log in.
2. View available Doctors.
3. Select a Doctor and available appointment slot.
4. Book an appointment.
5. View appointment confirmation and token.
6. Track appointment history and queue information.

### Doctor
1. Log in securely.
2. View daily appointments.
3. Start a patient visit.
4. Complete the visit and update its status.

### Receptionist
1. Log in securely.
2. Register or search Patients.
3. Publish Doctor availability.
4. Book appointments for Patients.
5. View daily appointment schedules.
6. Check in Patients.

## 7. Appointment and Queue Management

- Receptionists publish available appointment slots.
- Patients select an available Doctor and slot.
- The system prevents concurrent double bookings.
- Each Doctor receives a daily sequential token number.
- Queue position is calculated from active appointments.
- Estimated waiting time is calculated using the configured appointment duration.

**Default appointment duration:** 15 minutes.

**Default clinic timezone:** Asia/Kolkata.

## 8. Installation and Setup

### Requirements

- Node.js 18.11 or newer.
- npm.
- MongoDB local installation or MongoDB Atlas account.
- Git.
- Visual Studio Code.

### Step 1: Clone the Repository

```powershell
git clone https://github.com/harshada-ingale/ClinicQueue.git
cd ClinicQueue
```

### Step 2: Install Dependencies

```powershell
npm --prefix client install
npm --prefix server install
```

### Step 3: Configure Environment Variables

Copy `server/.env.example` to `server/.env`.

Configure the required environment variables:

| Variable | Purpose |
|---|---|
| PORT | Backend server port |
| MONGODB_URI | MongoDB connection string |
| JWT_SECRET | Private JWT signing secret |
| JWT_EXPIRES_IN | JWT lifetime |
| CLIENT_ORIGIN | Allowed frontend origin |
| CLINIC_TIME_ZONE | Clinic timezone |
| APPOINTMENT_DURATION_MINUTES | Appointment duration |

Use your own MongoDB connection string and a secure JWT secret.

**Important:** Never commit `.env` files or expose database credentials and signing secrets.

### Step 4: Run the Backend

Open a terminal in the project directory:

```powershell
npm --prefix server run dev
```

Backend API:

`http://localhost:5000`

### Step 5: Run the Frontend

Open another terminal:

```powershell
npm --prefix client run dev
```

Open the application:

`http://localhost:5173`

## 9. Testing and Verification

### Run Backend Tests

```powershell
npm --prefix server test
```

### Run Backend Checks

```powershell
npm --prefix server run check
```

### Build Frontend

```powershell
npm --prefix client run build
```

### Latest Verification Results

| Test / Verification | Result |
|---|---|
| Backend automated tests | 30 passed |
| Backend test failures | 0 |
| Frontend production build | Successful |
| Frontend modules transformed | 45 |
| Manual appointment booking | Verified |
| Doctor visit workflow | Verified |
| Appointment history | Verified |
| Double-booking prevention | Verified |

## 10. Screenshots and Demonstration

Application screenshots are available in the `docs/screenshots/` directory.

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

## 11. AI Development Experience – Code0 VS Code Extension

I used the Code0 VS Code Extension during the development of ClinicQueue to assist with project planning, implementation, debugging, and testing.

I reviewed the generated changes and independently verified the application functionality before accepting the implementation.

### Activity 1: MERN Project Scaffolding

- **Code0 assistance:** Assisted with planning and creating the initial React frontend and Express backend structure.
- **Independent verification:** Reviewed the folder structure, installed dependencies, and ran backend checks and frontend builds.
- **Outcome:** Established the initial MERN project foundation.

### Activity 2: Authentication and Authorization

- **Code0 assistance:** Assisted with implementing patient registration, login, password hashing, JWT authentication using HttpOnly cookies, and role-based access.
- **Independent verification:** Tested registration and login, protected routes, and role restrictions.
- **Outcome:** Implemented authentication for Patient, Doctor, and Receptionist roles.

### Activity 3: Role-Based Dashboard Development

- **Code0 assistance:** Assisted with developing separate Patient, Doctor, and Receptionist modules.
- **Independent verification:** Tested patient booking and appointment history, doctor appointment management, and receptionist patient management.
- **Outcome:** Implemented separate dashboards for the three user roles.

### Activity 4: Appointment Booking and Queue Management

- **Code0 assistance:** Assisted with appointment APIs, slot availability, token allocation, and queue management.
- **Independent verification:** Tested appointment booking, token generation, queue status, and duplicate-slot prevention.
- **Outcome:** Implemented appointment scheduling and queue management workflows.

### Activity 5: Testing and Debugging

- **Code0 assistance:** Assisted with debugging and reviewing implementation issues during development.
- **Independent verification:** Ran the backend automated test suite and frontend production build.
- **Outcome:** All 30 backend tests passed, and the frontend production build completed successfully.

## 12. Limitations and Future Enhancements

The current application focuses on core clinic appointment and queue workflows.

Possible future enhancements include:

- Patient-facing appointment cancellation.
- Cancellation controls in the Receptionist dashboard.
- Password reset and email verification.
- Email and SMS appointment reminders.
- Recurring Doctor availability schedules.
- Online payment integration.
- Administrator dashboard and analytics.
- Real-time queue updates.

## 13. GitHub Repository

**Repository:** https://github.com/harshada-ingale/ClinicQueue

## 14. Project Information

- **Project Name:** ClinicQueue
- **Project Type:** MERN Stack Web Application
- **Purpose:** Smart Clinic Appointment and Queue Management
- **Developer:** Harshada Changdev Ingale
- **Technology:** MongoDB, Express.js, React.js, Node.js
- **AI Development Tool:** Code0 VS Code Extension

---

**ClinicQueue – Making Clinic Appointment and Queue Management Simpler.**