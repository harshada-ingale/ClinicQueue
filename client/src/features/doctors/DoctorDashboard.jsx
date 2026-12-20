import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import { getDoctorProfile, updateDoctorProfile } from "./doctorApi.js";
import "./DoctorDashboard.css";

function validateProfile({ name, specialization }) {
  if (!name.trim() || name.trim().length > 100) {
    return "Enter your name (up to 100 characters).";
  }
  if (!specialization.trim() || specialization.trim().length > 100) {
    return "Enter your specialization (up to 100 characters).";
  }
  return "";
}

export default function DoctorDashboard() {
  const { user, loading: authLoading, logout, updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!user || user.role !== "Doctor") return undefined;
    let active = true;

    getDoctorProfile()
      .then((doctorProfile) => {
        if (active) setProfile(doctorProfile);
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
    return <main className="doctor-loading" role="status">Loading your account...</main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "Doctor") return <Navigate to="/" replace />;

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
      const updatedProfile = await updateDoctorProfile({
        name: profile.name,
        specialization: profile.specialization,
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
    <main className="doctor-dashboard">
      <header className="doctor-header">
        <a className="doctor-brand" href="/doctor">ClinicQueue</a>
        <button className="doctor-signout" type="button" onClick={handleLogout}>
          Sign out
        </button>
      </header>

      <div className="doctor-content">
        <section className="doctor-heading" aria-labelledby="doctor-dashboard-title">
          <div>
            <p className="doctor-eyebrow">Doctor portal</p>
            <h1 id="doctor-dashboard-title">Your dashboard</h1>
            <p>Manage your professional profile and view your appointments.</p>
          </div>
        </section>

        {error && <p className="doctor-alert doctor-alert-error" role="alert">{error}</p>}
        {notice && <p className="doctor-alert doctor-alert-success" role="status">{notice}</p>}

        {loading ? (
          <p className="doctor-loading" role="status">Loading your profile...</p>
        ) : profile ? (
          <div className="doctor-grid">
            <section className="doctor-card" aria-labelledby="doctor-profile-title">
              <div className="doctor-card-heading">
                <div>
                  <p className="doctor-eyebrow">Account</p>
                  <h2 id="doctor-profile-title">Your profile</h2>
                </div>
                <span className="doctor-role">{profile.role}</span>
              </div>
              <form className="doctor-profile-form" onSubmit={handleSubmit} noValidate>
                <label htmlFor="doctor-name">Full name</label>
                <input
                  id="doctor-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  maxLength={100}
                  required
                  value={profile.name}
                  onChange={(event) => setProfile({ ...profile, name: event.target.value })}
                />
                <label htmlFor="doctor-email">Email address</label>
                <input
                  id="doctor-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={profile.email}
                  readOnly
                  aria-describedby="doctor-email-note"
                />
                <p id="doctor-email-note" className="doctor-field-note">
                  Contact support if your account email needs to change.
                </p>
                <label htmlFor="doctor-specialization">Specialization</label>
                <input
                  id="doctor-specialization"
                  name="specialization"
                  type="text"
                  maxLength={100}
                  required
                  value={profile.specialization}
                  onChange={(event) => setProfile({ ...profile, specialization: event.target.value })}
                />
                <p className="doctor-field-note">
                  Your account role and sign-in details cannot be changed here.
                </p>
                <button className="doctor-primary-button" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </form>
            </section>

            <section className="doctor-card doctor-appointments" aria-labelledby="doctor-appointments-title">
              <p className="doctor-eyebrow">Schedule</p>
              <h2 id="doctor-appointments-title">Appointments</h2>
              <div className="doctor-empty-state">
                <span className="doctor-calendar-icon" aria-hidden="true">▦</span>
                <p>Your appointments will appear here when the Appointment Module is available.</p>
                <span className="doctor-status">Not connected yet</span>
              </div>
            </section>
          </div>
        ) : (
          <p className="doctor-loading">Your profile could not be loaded.</p>
        )}
      </div>
    </main>
  );
}
