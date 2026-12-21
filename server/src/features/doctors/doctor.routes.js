import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorizeRole.js";
import {
  listDoctorAppointments,
  updateDoctorAppointmentStatus,
} from "../appointments/appointment.controller.js";
import { getProfile, updateProfile } from "./doctor.controller.js";

const router = Router();

router.use(authenticate, authorizeRole("Doctor"));
router.get("/me", asyncHandler(getProfile));
router.patch("/me", asyncHandler(updateProfile));
router.get("/appointments", asyncHandler(listDoctorAppointments));
router.patch(
  "/appointments/:appointmentId/status",
  asyncHandler(updateDoctorAppointmentStatus),
);

export default router;
