
import { Router } from "express";

import {
  signup,
  login,
} from "../controllers/auth.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// Public routes
router.post("/signup", signup);
router.post("/login", login);

// Protected route
router.get("/me", authenticate, (req, res) => {
  res.status(200).json({
    user: req.user,
  });
});

export default router;
