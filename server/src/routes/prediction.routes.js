
import { Router } from "express";

import {
  submitPrediction,
  fetchPredictionDistribution,
  fetchMyPredictions,
} from "../controllers/prediction.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

// Submit a prediction (login required).
router.post(
  "/:matchId/predictions",
  authenticate,
  submitPrediction
);

// Retrieve the signed-in user's prediction history.
router.get(
  "/:matchId/my-predictions",
  authenticate,
  fetchMyPredictions
);

// View prediction distribution (public).
router.get(
  "/:matchId/predictions",
  fetchPredictionDistribution
);

export default router;
