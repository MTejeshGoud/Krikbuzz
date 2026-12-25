import { Router } from "express";

import { simulateBalls } from "../controllers/simulator.controller.js";
import {
  authenticate,
  authorize,
} from "../middleware/auth.middleware.js";

const router = Router();

// Admin only: bowl simulated balls on a match.
router.post(
  "/:matchId/simulate",
  authenticate,
  authorize("admin"),
  simulateBalls
);

export default router;
