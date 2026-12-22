
import { Router } from "express";

import {
  sendChatMessage,
  fetchChatMessages,
} from "../controllers/chat.controller.js";

import { authenticate } from "../middleware/auth.middleware.js";
import { chatRateLimit } from "../middleware/chat-rate-limit.middleware.js";

const router = Router();

// Read recent approved messages.
router.get(
  "/:matchId/chat",
  fetchChatMessages
);

// Send a message: authentication -> rate limit -> controller.
router.post(
  "/:matchId/chat",
  authenticate,
  chatRateLimit,
  sendChatMessage
);

export default router;
