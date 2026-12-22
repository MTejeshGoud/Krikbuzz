
import {
  createChatMessage,
  getChatMessages,
} from "../services/chat.service.js";

const isValidMatchId = (value) =>
  /^\d+$/.test(String(value)) &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) > 0;

export const sendChatMessage = async (req, res) => {
  try {
    const { matchId } = req.params;
    const { message } = req.body;

    if (!isValidMatchId(matchId)) {
      return res.status(400).json({
        error: "Invalid match ID",
      });
    }

    if (typeof message !== "string") {
      return res.status(400).json({
        error: "Message must be a string",
      });
    }

    const trimmedMessage = message.trim();

    if (trimmedMessage.length < 1 || trimmedMessage.length > 1000) {
      return res.status(400).json({
        error: "Message must contain between 1 and 1000 characters",
      });
    }

    const savedMessage = await createChatMessage({
      userId: req.user.id,
      matchId: Number(matchId),
      message: trimmedMessage,
    });

    return res.status(201).json({
      message: "Chat message sent successfully",
      chatMessage: savedMessage,
    });
  } catch (error) {
    console.error("Chat submission error:", error);

    return res.status(error.statusCode || 500).json({
      error: error.message || "Failed to send chat message",
    });
  }
};

export const fetchChatMessages = async (req, res) => {
  try {
    const { matchId } = req.params;
    const requestedLimit = req.query.limit ?? "50";

    if (!isValidMatchId(matchId)) {
      return res.status(400).json({
        error: "Invalid match ID",
      });
    }

    if (
      !/^\d+$/.test(String(requestedLimit)) ||
      !Number.isSafeInteger(Number(requestedLimit)) ||
      Number(requestedLimit) < 1 ||
      Number(requestedLimit) > 100
    ) {
      return res.status(400).json({
        error: "limit must be between 1 and 100",
      });
    }

    const messages = await getChatMessages({
      matchId: Number(matchId),
      limit: Number(requestedLimit),
    });

    return res.status(200).json({
      matchId: Number(matchId),
      count: messages.length,
      messages,
    });
  } catch (error) {
    console.error("Chat history error:", error);

    return res.status(error.statusCode || 500).json({
      error: error.message || "Failed to fetch chat history",
    });
  }
};
