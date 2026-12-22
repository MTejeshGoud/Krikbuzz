
import { Router } from "express";

import {
  submitPrediction,
  fetchPredictionDistribution,
} from "../controllers/prediction.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// Submit a prediction (login required).
router.post(
  "/:matchId/predictions",
  authenticate,
  submitPrediction
);

// View prediction distribution (public).
router.get(
  "/:matchId/predictions",
  fetchPredictionDistribution
);

export default router;
