import { Link, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./features/auth/AuthProvider.jsx";
import LoginPage from "./features/auth/LoginPage.jsx";
import RegisterPage from "./features/auth/RegisterPage.jsx";
import DoctorDashboard from "./features/doctors/DoctorDashboard.jsx";
import PatientDashboard from "./features/patients/PatientDashboard.jsx";
import ReceptionistDashboard from "./features/receptionists/ReceptionistDashboard.jsx";

function HomePage() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return <main className="welcome"><p role="status">Loading your session...</p></main>;
  }

  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "Patient") return <Navigate to="/patient" replace />;
  if (user.role === "Doctor") return <Navigate to="/doctor" replace />;
  if (user.role === "Receptionist") return <Navigate to="/receptionist" replace />;

  return (
    <main className="welcome">
      <p className="eyebrow">ClinicQueue</p>
      <h1>Welcome, {user.name}.</h1>
      <p className="description">Signed in as {user.role.toLowerCase()}.</p>
      <button className="secondary-button" type="button" onClick={logout}>Sign out</button>
    </main>
  );
}

function ReceptionistRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <main className="welcome"><p role="status">Loading your session...</p></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "Receptionist") return <Navigate to="/" replace />;
  return <ReceptionistDashboard />;
}

function DoctorRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <main className="welcome"><p role="status">Loading your session...</p></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "Doctor") return <Navigate to="/" replace />;
  return <DoctorDashboard />;
}

function PatientRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <main className="welcome"><p role="status">Loading your session...</p></main>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "Patient") return <Navigate to="/" replace />;
  return <PatientDashboard />;
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<HomePage />} />
        <Route path="/doctor" element={<DoctorRoute />} />
        <Route path="/patient" element={<PatientRoute />} />
        <Route path="/receptionist" element={<ReceptionistRoute />} />
        <Route path="*" element={<main className="welcome"><p>Page not found.</p><Link to="/">Go home</Link></main>} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
