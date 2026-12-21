import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/authenticate.js";
import { authorizeRole } from "../../middleware/authorizeRole.js";
import { createPatient, listPatients } from "./receptionist.controller.js";

const router = Router();

router.use(authenticate, authorizeRole("Receptionist"));
router.get("/patients", asyncHandler(listPatients));
router.post("/patients", asyncHandler(createPatient));

export default router;
