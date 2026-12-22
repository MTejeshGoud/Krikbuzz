
import { Router } from "express";

import {
  fetchCommentaries,
} from "../controllers/commentary.controller.js";

const router = Router();

router.get(
  "/:matchId/commentary",
  fetchCommentaries
);

export default router;
