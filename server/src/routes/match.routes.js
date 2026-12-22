
import { Router } from "express";

import {
  listMatches,
  getMatchDetails,
  addMatch,
} from "../controllers/match.controller.js";

import {
  authenticate,
  authorize,
} from "../middleware/auth.middleware.js";

const router = Router();

// Public: retrieve all matches
router.get("/", listMatches);

// Public: retrieve one match
router.get("/:id", getMatchDetails);

// Admin only: create a match
router.post(
  "/",
  authenticate,
  authorize("admin"),
  addMatch
);

export default router;
