
import { Router } from "express";
import { askMatch } from "../controllers/ask-match.controller.js";
import { askMatchLimiter } from "../middleware/security.middleware.js";

const router = Router();

router.post(
  "/:matchId/ask",
  askMatchLimiter,
  askMatch
);

export default router;
