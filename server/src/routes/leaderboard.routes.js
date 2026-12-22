
import { Router } from "express";
import {
  fetchMatchLeaderboard,
} from "../controllers/leaderboard.controller.js";

const router = Router();

// Public match leaderboard.
router.get(
  "/:matchId/leaderboard",
  fetchMatchLeaderboard
);

export default router;
