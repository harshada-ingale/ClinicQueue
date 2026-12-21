import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import appointmentRoutes from "./features/appointments/appointment.routes.js";
import authRoutes from "./features/auth/auth.routes.js";
import doctorRoutes from "./features/doctors/doctor.routes.js";
import patientRoutes from "./features/patients/patient.routes.js";
import receptionistRoutes from "./features/receptionists/receptionist.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  }),
);
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

app.get("/", (_request, response) => {
  response.send("ClinicQueue API scaffold");
});

app.use("/api/auth", authRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/receptionists", receptionistRoutes);
app.use(errorHandler);

export default app;
