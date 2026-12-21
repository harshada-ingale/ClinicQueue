import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider.jsx";
import { registerPatient, searchPatients } from "./receptionistApi.js";
import "./ReceptionistDashboard.css";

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
  const [search, setSearch] = useState("");
  const [listLoading, setListLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
      </div>
    </main>
  );
}
