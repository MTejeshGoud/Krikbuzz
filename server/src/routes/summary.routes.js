import { Router } from "express";
import { getInningsSummary } from "../controllers/summary.controller.js";
const router = Router();
router.get("/:matchId/summary", getInningsSummary);
export default router;
