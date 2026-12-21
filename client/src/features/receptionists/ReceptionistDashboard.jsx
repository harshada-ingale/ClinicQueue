import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import {
  createAvailability,
  createReceptionistAppointment,
  deleteAvailability,
  getReceptionistAppointments,
  listReceptionistAvailableSlots,
  listReceptionistDoctors,
  updateReceptionistAppointment,
} from "../appointments/appointmentApi.js";
import { registerPatient, searchPatients } from "./receptionistApi.js";
import "./ReceptionistDashboard.css";

const CLINIC_TIME_ZONE = "Asia/Kolkata";

function clinicToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function clinicWallTimeToIso(date, time) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = target;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: CLINIC_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(candidate));
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const observed = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
    );
    candidate += target - observed;
  }
  return new Date(candidate).toISOString();
}

function clinicTimeLabel(value) {
  return new Date(value).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: CLINIC_TIME_ZONE,
  });
}

function validatePatient({ name, email, password }) {
  if (!name.trim() || name.trim().length > 100) {
    return "Enter the patient's name (up to 100 characters).";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 254) {
    return "Enter a valid email address.";
  }
  if (password.length < 12) return "Use a password with at least 12 characters.";
  if (new TextEncoder().encode(password).length > 72) {
    return "Password must be no more than 72 bytes.";
  }
  return "";
}

export default function ReceptionistDashboard() {
  const { user, loading: authLoading, logout } = useAuth();
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [selectedPatient, setSelectedPatient] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [scheduleDate, setScheduleDate] = useState(clinicToday);
  const [scheduleTime, setScheduleTime] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(clinicToday);
  const [listLoading, setListLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [savingAppointment, setSavingAppointment] = useState(false);
  const [updatingAppointment, setUpdatingAppointment] = useState("");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPatients = useCallback(async (query) => {
    setListLoading(true);
    setError("");
    try {
      const results = await searchPatients(query);
      setPatients(results);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || user.role !== "Receptionist") return undefined;
    const timer = window.setTimeout(() => {
      loadPatients(search);
    }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [user, search, loadPatients]);

  useEffect(() => {
    if (!user || user.role !== "Receptionist") return undefined;
    let active = true;
    listReceptionistDoctors()
      .then((result) => {
        if (!active) return;
        setDoctors(result);
        setSelectedDoctor(result[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const refreshAppointmentData = useCallback(async () => {
    const [availableSlots, dailyAppointments] = await Promise.all([
      selectedDoctor && scheduleDate
        ? listReceptionistAvailableSlots(selectedDoctor, scheduleDate)
        : [],
      getReceptionistAppointments(appointmentDate),
    ]);
    setSlots(availableSlots);
    setAppointments(dailyAppointments);
    setSelectedSlot("");
  }, [selectedDoctor, scheduleDate, appointmentDate]);

  useEffect(() => {
    if (!user || user.role !== "Receptionist") return undefined;
    let active = true;
    Promise.all([
      selectedDoctor && scheduleDate
        ? listReceptionistAvailableSlots(selectedDoctor, scheduleDate)
        : [],
      getReceptionistAppointments(appointmentDate),
    ])
      .then(([availableSlots, dailyAppointments]) => {
        if (!active) return;
        setSlots(availableSlots);
        setAppointments(dailyAppointments);
        setSelectedSlot("");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [user, selectedDoctor, scheduleDate, appointmentDate]);

  if (authLoading) {
    return <main className="receptionist-loading" role="status">Loading your account...</main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "Receptionist") return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const validationError = validatePatient(form);
    if (validationError) {
      setError(validationError);
      setNotice("");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const created = await registerPatient(form);
      setForm({ name: "", email: "", password: "" });
      setNotice(`Patient account created for ${created.name}.`);
      setSearch("");
      await loadPatients("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAvailabilitySubmit(event) {
    event.preventDefault();
    if (!selectedDoctor || !scheduleDate || !scheduleTime) {
      setError("Choose a Doctor, clinic date, and time.");
      return;
    }
    setSavingSchedule(true);
    setError("");
    setNotice("");
    try {
      await createAvailability(selectedDoctor, clinicWallTimeToIso(scheduleDate, scheduleTime));
      setScheduleTime("");
      await refreshAppointmentData();
      setNotice("Doctor availability was published.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleRemoveSlot(slotId) {
    setError("");
    setNotice("");
    try {
      await deleteAvailability(slotId);
      await refreshAppointmentData();
      setNotice("Availability was removed.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleAppointmentSubmit(event) {
    event.preventDefault();
    if (!selectedPatient || !selectedSlot) {
      setError("Choose a patient and an available time.");
      return;
    }
    setSavingAppointment(true);
    setError("");
    setNotice("");
    try {
      await createReceptionistAppointment(selectedPatient, selectedSlot);
      await refreshAppointmentData();
      setNotice("Appointment created.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingAppointment(false);
    }
  }

  async function handleAppointmentStatus(appointmentId, status) {
    setUpdatingAppointment(appointmentId);
    setError("");
    setNotice("");
    try {
      const updated = await updateReceptionistAppointment(appointmentId, status);
      setAppointments((current) => current.map((appointment) => (
        appointment.id === updated.id ? updated : appointment
      )));
      await refreshAppointmentData();
      setNotice(status === "Cancelled" ? "Appointment cancelled." : "Patient checked in.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUpdatingAppointment("");
    }
  }

  async function handleLogout() {
    setError("");
    try {
      await logout();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="receptionist-dashboard">
      <header className="receptionist-header">
        <a className="receptionist-brand" href="/receptionist">ClinicQueue</a>
        <div className="receptionist-user">
          <span>{user.name}</span>
          <button className="receptionist-signout" type="button" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="receptionist-content">
        <section className="receptionist-heading" aria-labelledby="receptionist-dashboard-title">
          <p className="receptionist-eyebrow">Receptionist portal</p>
          <h1 id="receptionist-dashboard-title">Patient management</h1>
          <p>Find registered patients or create a Patient account.</p>
        </section>

        {error && <p className="receptionist-alert receptionist-alert-error" role="alert">{error}</p>}
        {notice && <p className="receptionist-alert receptionist-alert-success" role="status">{notice}</p>}

        <div className="receptionist-grid">
          <section className="receptionist-card patient-directory" aria-labelledby="patient-directory-title">
            <div className="receptionist-card-heading">
              <div>
                <p className="receptionist-eyebrow">Directory</p>
                <h2 id="patient-directory-title">Registered patients</h2>
              </div>
              <span className="receptionist-count" aria-label={`${patients.length} patients`}>
                {patients.length}
              </span>
            </div>
            <label className="receptionist-search-label" htmlFor="patient-search">Search patients</label>
            <input
              id="patient-search"
              className="receptionist-search"
              type="search"
              value={search}
              maxLength={100}
              placeholder="Search by name or email"
              onChange={(event) => setSearch(event.target.value)}
            />
            {listLoading ? (
              <p className="receptionist-empty" role="status">Loading patients...</p>
            ) : patients.length ? (
              <ul className="patient-list">
                {patients.map((patient) => (
                  <li className="patient-list-item" key={patient.id}>
                    <span className="patient-avatar" aria-hidden="true">
                      {patient.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="patient-list-details">
                      <strong>{patient.name}</strong>
                      <span>{patient.email}</span>
                    </span>
                    <span className="patient-list-role">{patient.role}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="receptionist-empty">
                {search ? "No patients match your search." : "No patient accounts have been registered yet."}
              </p>
            )}
          </section>

          <section className="receptionist-card" aria-labelledby="register-patient-title">
            <p className="receptionist-eyebrow">New account</p>
            <h2 id="register-patient-title">Register a patient</h2>
            <p className="receptionist-card-description">
              The account will be created with the Patient role.
            </p>
            <form className="receptionist-form" onSubmit={handleSubmit} noValidate>
              <label htmlFor="new-patient-name">Full name</label>
              <input
                id="new-patient-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={100}
                required
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
              <label htmlFor="new-patient-email">Email address</label>
              <input
                id="new-patient-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
              <label htmlFor="new-patient-password">Temporary password</label>
              <input
                id="new-patient-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                required
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
              />
              <p className="receptionist-field-note">
                Use at least 12 characters. Passwords are never displayed in patient records.
              </p>
              <button className="receptionist-primary-button" type="submit" disabled={saving}>
                {saving ? "Creating account..." : "Create Patient account"}
              </button>
            </form>
          </section>
        </div>

        <div className="receptionist-appointment-grid">
          <section className="receptionist-card" aria-labelledby="availability-title">
            <p className="receptionist-eyebrow">Doctor schedule</p>
            <h2 id="availability-title">Publish availability</h2>
            <form className="receptionist-form" onSubmit={handleAvailabilitySubmit}>
              <label htmlFor="availability-doctor">Doctor</label>
              <select
                id="availability-doctor"
                value={selectedDoctor}
                onChange={(event) => setSelectedDoctor(event.target.value)}
                disabled={!doctors.length}
                required
              >
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}{doctor.specialization ? ` · ${doctor.specialization}` : ""}
                  </option>
                ))}
              </select>
              <label htmlFor="availability-date">Clinic date</label>
              <input
                id="availability-date"
                type="date"
                value={scheduleDate}
                onChange={(event) => setScheduleDate(event.target.value)}
                required
              />
              <label htmlFor="availability-time">Start time (Asia/Kolkata)</label>
              <input
                id="availability-time"
                type="time"
                value={scheduleTime}
                onChange={(event) => setScheduleTime(event.target.value)}
                step="900"
                required
              />
              <p className="receptionist-field-note">Each published slot is 15 minutes long.</p>
              <button
                className="receptionist-primary-button"
                type="submit"
                disabled={savingSchedule || !doctors.length}
              >
                {savingSchedule ? "Publishing..." : "Publish time slot"}
              </button>
            </form>

            <h3 className="receptionist-subheading">Open slots for this Doctor</h3>
            {slots.length ? (
              <ul className="receptionist-slot-list">
                {slots.map((slot) => (
                  <li key={slot.id}>
                    <span>{clinicTimeLabel(slot.startsAt)}</span>
                    <button type="button" onClick={() => handleRemoveSlot(slot.id)}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="receptionist-empty">No open slots on this date.</p>
            )}
          </section>

          <section className="receptionist-card" aria-labelledby="manage-appointments-title">
            <p className="receptionist-eyebrow">Front desk</p>
            <h2 id="manage-appointments-title">Manage appointments</h2>
            <form className="receptionist-form" onSubmit={handleAppointmentSubmit}>
              <label htmlFor="appointment-date">Clinic date</label>
              <input
                id="appointment-date"
                type="date"
                value={scheduleDate}
                onChange={(event) => setScheduleDate(event.target.value)}
                required
              />
              <label htmlFor="appointment-doctor">Doctor</label>
              <select
                id="appointment-doctor"
                value={selectedDoctor}
                onChange={(event) => setSelectedDoctor(event.target.value)}
                disabled={!doctors.length}
                required
              >
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name}{doctor.specialization ? ` · ${doctor.specialization}` : ""}
                  </option>
                ))}
              </select>
              <label htmlFor="appointment-patient">Patient</label>
              <select
                id="appointment-patient"
                value={selectedPatient}
                onChange={(event) => setSelectedPatient(event.target.value)}
                required
              >
                <option value="">Select a registered patient</option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.name} · {patient.email}
                  </option>
                ))}
              </select>
              <label htmlFor="appointment-slot">Available time</label>
              <select
                id="appointment-slot"
                value={selectedSlot}
                onChange={(event) => setSelectedSlot(event.target.value)}
                disabled={!slots.length}
                required
              >
                <option value="">Select an open time</option>
                {slots.map((slot) => (
                  <option key={slot.id} value={slot.id}>{clinicTimeLabel(slot.startsAt)}</option>
                ))}
              </select>
              <button
                className="receptionist-primary-button"
                type="submit"
                disabled={savingAppointment || !patients.length || !slots.length}
              >
                {savingAppointment ? "Creating..." : "Create appointment"}
              </button>
            </form>

            <div className="receptionist-appointments-heading">
              <h3 className="receptionist-subheading">Daily appointments</h3>
              <input
                aria-label="Appointments clinic date"
                type="date"
                value={appointmentDate}
                onChange={(event) => setAppointmentDate(event.target.value)}
              />
            </div>
            {appointments.length ? (
              <ul className="receptionist-appointment-list">
                {appointments.map((appointment) => (
                  <li key={appointment.id}>
                    <div className="receptionist-appointment-details">
                      <strong>{clinicTimeLabel(appointment.startsAt)} · Token {appointment.tokenNumber}</strong>
                      <span>{appointment.patient?.name || "Patient"} · {appointment.doctor?.name || "Doctor"}</span>
                      <span>{appointment.status}</span>
                    </div>
                    <div className="receptionist-appointment-actions">
                      {appointment.status === "Booked" && (
                        <button
                          type="button"
                          disabled={updatingAppointment === appointment.id}
                          onClick={() => handleAppointmentStatus(appointment.id, "Checked In")}
                        >
                          Check in
                        </button>
                      )}
                      {["Booked", "Checked In"].includes(appointment.status) && (
                        <button
                          type="button"
                          disabled={updatingAppointment === appointment.id}
                          onClick={() => handleAppointmentStatus(appointment.id, "Cancelled")}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="receptionist-empty">No appointments for this clinic date.</p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
