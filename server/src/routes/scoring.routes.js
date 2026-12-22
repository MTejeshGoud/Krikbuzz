
import { Router } from "express";

import {
  startInnings,
  addBall,
  fetchScorecard,
  fetchBalls,
} from "../controllers/scoring.controller.js";

import {
  authenticate,
  authorize,
} from "../middleware/auth.middleware.js";

const router = Router();

// Public scorecard
router.get("/:matchId/scorecard", fetchScorecard);

// Public ball history
router.get("/:matchId/balls", fetchBalls);

// Admin starts an innings
router.post(
  "/:matchId/innings",
  authenticate,
  authorize("admin"),
  startInnings
);

// Admin records a delivery
router.post(
  "/:matchId/balls",
  authenticate,
  authorize("admin"),
  addBall
);

export default router;
