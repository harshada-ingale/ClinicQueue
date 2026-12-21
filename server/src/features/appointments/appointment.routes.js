import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorizeRole.js";
import {
  bookOwnAppointment,
  createAvailability,
  createReceptionistAppointment,
  listAvailableDates,
  listAvailableSlots,
  listDoctors,
  listReceptionistAppointments,
  removeAvailability,
  updateReceptionistAppointmentStatus,
} from "./appointment.controller.js";

const router = Router();

router.use(authenticate);
router.get("/doctors", authorizeRole("Patient"), asyncHandler(listDoctors));
router.get("/availability/dates", authorizeRole("Patient"), asyncHandler(listAvailableDates));
router.get("/availability", authorizeRole("Patient"), asyncHandler(listAvailableSlots));
router.post("/", authorizeRole("Patient"), asyncHandler(bookOwnAppointment));
router.post("/availability", authorizeRole("Receptionist"), asyncHandler(createAvailability));
router.delete("/availability/:slotId", authorizeRole("Receptionist"), asyncHandler(removeAvailability));
router.get("/receptionist", authorizeRole("Receptionist"), asyncHandler(listReceptionistAppointments));
router.post("/receptionist", authorizeRole("Receptionist"), asyncHandler(createReceptionistAppointment));
router.patch(
  "/receptionist/:appointmentId/status",
  authorizeRole("Receptionist"),
  asyncHandler(updateReceptionistAppointmentStatus),
);

export default router;
