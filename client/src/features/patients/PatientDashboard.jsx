import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import {
  getPatientProfile,
  updatePatientProfile,
} from "./patientApi.js";
import {
  bookAppointment,
  getPatientAppointments,
  listAvailableDates,
  listAvailableSlots,
  listDoctors,
} from "../appointments/appointmentApi.js";
import "./PatientDashboard.css";

const dateLabel = (value) => new Date(`${value}T12:00:00Z`).toLocaleDateString(undefined, {
  dateStyle: "long",
  timeZone: "UTC",
});
const timeLabel = (value) => new Date(value).toLocaleTimeString(undefined, {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

function validateProfile({ name, email }) {
  if (!name.trim() || name.trim().length > 100) {
    return "Enter your name (up to 100 characters).";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 254) {
    return "Enter a valid email address.";
  }
  return "";
}

export default function PatientDashboard() {
  const { user, loading: authLoading, logout, updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [dates, setDates] = useState([]);
  const [slots, setSlots] = useState([]);
  const [doctorId, setDoctorId] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!user || user.role !== "Patient") return undefined;
    let active = true;

    Promise.all([getPatientProfile(), getPatientAppointments(), listDoctors()])
      .then(([patientProfile, history, availableDoctors]) => {
        if (!active) return;
        setProfile(patientProfile);
        setAppointments(history);
        setDoctors(availableDoctors);
        setDoctorId(availableDoctors[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!doctorId) {
      setDates([]);
      setAppointmentDate("");
      setSlots([]);
      return undefined;
    }
    let active = true;
    listAvailableDates(doctorId)
      .then((availableDates) => {
        if (!active) return;
        setDates(availableDates);
        setAppointmentDate(availableDates[0] || "");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [doctorId]);

  useEffect(() => {
    if (!doctorId || !appointmentDate) {
      setSlots([]);
      setSelectedSlot("");
      return undefined;
    }
    let active = true;
    listAvailableSlots(doctorId, appointmentDate)
      .then((availableSlots) => {
        if (!active) return;
        setSlots(availableSlots);
        setSelectedSlot("");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [doctorId, appointmentDate]);

  if (authLoading) {
    return <main className="patient-loading" role="status">Loading your account...</main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "Patient") return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const validationError = validateProfile(profile);
    if (validationError) {
      setError(validationError);
      setNotice("");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updatedProfile = await updatePatientProfile({
        name: profile.name,
        email: profile.email,
      });
      setProfile(updatedProfile);
      updateUser(updatedProfile);
      setNotice("Your profile has been updated.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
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

  async function handleBookAppointment(event) {
    event.preventDefault();
    if (!selectedSlot) {
      setError("Choose an available appointment time.");
      return;
    }
    setBooking(true);
    setError("");
    setNotice("");
    try {
      await bookAppointment(selectedSlot);
      const [updatedAppointments, availableSlots, availableDates] = await Promise.all([
        getPatientAppointments(),
        listAvailableSlots(doctorId, appointmentDate),
        listAvailableDates(doctorId),
      ]);
      setAppointments(updatedAppointments);
      setSlots(availableSlots);
      setDates(availableDates);
      setAppointmentDate(availableDates.includes(appointmentDate)
        ? appointmentDate
        : availableDates[0] || "");
      setSelectedSlot("");
      setNotice("Your appointment has been booked.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBooking(false);
    }
  }

  return (
    <main className="patient-dashboard">
      <header className="patient-header">
        <a className="patient-brand" href="/patient">ClinicQueue</a>
        <button className="patient-signout" type="button" onClick={handleLogout}>
          Sign out
        </button>
      </header>

      <div className="patient-content">
        <section className="patient-heading" aria-labelledby="dashboard-title">
          <div>
            <p className="patient-eyebrow">Patient portal</p>
            <h1 id="dashboard-title">Your dashboard</h1>
            <p>Manage your profile and review your appointment history.</p>
          </div>
        </section>

        {error && <p className="patient-alert patient-alert-error" role="alert">{error}</p>}
        {notice && <p className="patient-alert patient-alert-success" role="status">{notice}</p>}

        {loading ? (
          <p className="patient-loading" role="status">Loading your profile...</p>
        ) : profile ? (
          <div className="patient-grid">
            <section className="patient-card" aria-labelledby="profile-title">
              <div className="patient-card-heading">
                <div>
                  <p className="patient-eyebrow">Account</p>
                  <h2 id="profile-title">Your profile</h2>
                </div>
                <span className="patient-role">{profile.role}</span>
              </div>
              <form className="patient-profile-form" onSubmit={handleSubmit} noValidate>
                <label htmlFor="patient-name">Full name</label>
                <input
                  id="patient-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  maxLength={100}
                  required
                  value={profile.name}
                  onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                />
                <label htmlFor="patient-email">Email address</label>
                <input
                  id="patient-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  value={profile.email}
                  onChange={(event) => setProfile({ ...profile, email: event.target.value })}
                />
                <p className="patient-field-note">
                  Your account role is managed separately and cannot be changed here.
                </p>
                <button className="patient-primary-button" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </form>
            </section>

            <section className="patient-card" aria-labelledby="book-appointment-title">
              <p className="patient-eyebrow">Appointments</p>
              <h2 id="book-appointment-title">Book an appointment</h2>
              <form className="patient-profile-form appointment-booking-form" onSubmit={handleBookAppointment}>
                <label htmlFor="appointment-doctor">Doctor</label>
                <select
                  id="appointment-doctor"
                  value={doctorId}
                  onChange={(event) => setDoctorId(event.target.value)}
                  disabled={!doctors.length}
                >
                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name}{doctor.specialization ? ` · ${doctor.specialization}` : ""}
                    </option>
                  ))}
                </select>
                {doctors.length > 0 && (
                  <>
                    <label htmlFor="appointment-date">Available date</label>
                    <select
                      id="appointment-date"
                      value={appointmentDate}
                      onChange={(event) => setAppointmentDate(event.target.value)}
                      disabled={!dates.length}
                    >
                      {dates.map((date) => <option key={date} value={date}>{dateLabel(date)}</option>)}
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
                        <option key={slot.id} value={slot.id}>{timeLabel(slot.startsAt)}</option>
                      ))}
                    </select>
                  </>
                )}
                {!doctors.length ? (
                  <p className="patient-empty-state">No Doctors are available yet.</p>
                ) : !dates.length ? (
                  <p className="patient-empty-state">No open appointment dates for this Doctor.</p>
                ) : !slots.length ? (
                  <p className="patient-empty-state">No open times on this date. Choose another date or Doctor.</p>
                ) : null}
                <button className="patient-primary-button" type="submit" disabled={booking || !selectedSlot}>
                  {booking ? "Booking..." : "Book appointment"}
                </button>
              </form>
            </section>

            <section className="patient-card patient-history patient-appointments" aria-labelledby="history-title">
              <p className="patient-eyebrow">Your schedule</p>
              <h2 id="history-title">Your appointments</h2>
              {appointments.length ? (
                <ul className="patient-appointment-list">
                  {appointments.map((appointment) => (
                    <li key={appointment.id}>
                      <div className="patient-appointment-main">
                        <strong>{appointment.doctor?.name || "Doctor"}</strong>
                        <span>{dateLabel(appointment.clinicDate)} · {timeLabel(appointment.startsAt)}</span>
                      </div>
                      <div className="patient-appointment-meta">
                        <span>Token {appointment.tokenNumber}</span>
                        <span>{appointment.status}</span>
                        {appointment.queuePosition && (
                          <span>Queue #{appointment.queuePosition} · about {appointment.estimatedWaitMinutes} min wait</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="patient-empty-state">You don’t have any appointments yet.</p>
              )}
            </section>
          </div>
        ) : (
          <p className="patient-loading">Your profile could not be loaded.</p>
        )}
      </div>
    </main>
  );
}
