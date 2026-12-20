import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorizeRole.js";
import {
  getAppointmentHistory,
  getProfile,
  updateProfile,
} from "./patient.controller.js";

const router = Router();

router.use(authenticate, authorizeRole("Patient"));
router.get("/me", asyncHandler(getProfile));
router.patch("/me", asyncHandler(updateProfile));
router.get("/me/appointments", getAppointmentHistory);

export default router;
