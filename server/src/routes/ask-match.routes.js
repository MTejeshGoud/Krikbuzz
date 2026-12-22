
import { Router } from "express";
import { askMatch } from "../controllers/ask-match.controller.js";

const router = Router();

router.post("/:matchId/ask", askMatch);

export default router;
