
import { Router } from "express";

import {
  signup,
  login,
} from "../controllers/auth.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { authLimiter } from "../middleware/security.middleware.js";

const router = Router();

// Public routes
router.post("/signup", authLimiter, signup);
router.post("/login", authLimiter, login);
// Protected route
router.get("/me", authenticate, (req, res) => {
  res.status(200).json({
    user: req.user,
  });
});

export default router;
