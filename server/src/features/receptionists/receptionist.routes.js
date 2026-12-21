import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorizeRole.js";
import {
  createAvailability,
  createReceptionistAppointment,
  listAvailableSlots,
  listReceptionistDoctors,
  listReceptionistAppointments,
  removeAvailability,
  updateReceptionistAppointmentStatus,
} from "../appointments/appointment.controller.js";
import { createPatient, listPatients } from "./receptionist.controller.js";

const router = Router();

router.use(authenticate, authorizeRole("Receptionist"));
router.get("/patients", asyncHandler(listPatients));
router.post("/patients", asyncHandler(createPatient));
router.get("/doctors", asyncHandler(listReceptionistDoctors));
router.get("/availability", asyncHandler(listAvailableSlots));
router.get("/appointments", asyncHandler(listReceptionistAppointments));
router.post("/appointments", asyncHandler(createReceptionistAppointment));
router.patch(
  "/appointments/:appointmentId/status",
  asyncHandler(updateReceptionistAppointmentStatus),
);
router.post("/availability", asyncHandler(createAvailability));
router.delete("/availability/:slotId", asyncHandler(removeAvailability));

export default router;
