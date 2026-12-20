import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import {
  getPatientAppointments,
  getPatientProfile,
  updatePatientProfile,
} from "./patientApi.js";
import "./PatientDashboard.css";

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
  const [appointments, setAppointments] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!user || user.role !== "Patient") return undefined;
    let active = true;

    Promise.all([getPatientProfile(), getPatientAppointments()])
      .then(([patientProfile, history]) => {
        if (!active) return;
        setProfile(patientProfile);
        setAppointments(history);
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

            <section className="patient-card patient-history" aria-labelledby="history-title">
              <p className="patient-eyebrow">Appointments</p>
              <h2 id="history-title">Appointment history</h2>
              {appointments?.available ? (
                appointments.appointments.length ? (
                  <ul className="appointment-list">
                    {appointments.appointments.map((appointment) => (
                      <li key={appointment.id}>{appointment.label}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="patient-empty-state">You don’t have any appointments yet.</p>
                )
              ) : (
                <div className="patient-empty-state">
                  <span className="history-icon" aria-hidden="true">▦</span>
                  <p>Appointment history will appear here when appointments are available.</p>
                  <span className="history-status">Not connected yet</span>
                </div>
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
