import { Router } from "express";
import {
  currentUser,
  login,
  logout,
  register,
} from "./auth.controller.js";
import { authenticate } from "../../middleware/authenticate.js";
import { requireSameOrigin } from "../../middleware/requireSameOrigin.js";
import { asyncHandler } from "../../middleware/asyncHandler.js";

const router = Router();

router.post("/register", requireSameOrigin, asyncHandler(register));
router.post("/login", requireSameOrigin, asyncHandler(login));
router.post("/logout", requireSameOrigin, logout);
router.get("/me", authenticate, currentUser);

export default router;
