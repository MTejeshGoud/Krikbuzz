
import { getMatchContext } from "../services/ask-match.service.js";
import { answerMatchQuestion } from "../services/ask-match-ai.service.js";

export const askMatch = async (req, res) => {
  try {
    const matchId = Number(req.params.matchId);
    const { question } = req.body;

    if (
      !Number.isSafeInteger(matchId) ||
      matchId <= 0
    ) {
      return res.status(400).json({
        error: "Invalid match ID",
      });
    }

    if (
      typeof question !== "string" ||
      question.trim().length === 0 ||
      question.trim().length > 500
    ) {
      return res.status(400).json({
        error: "Question must contain 1–500 characters",
      });
    }

    const context = await getMatchContext(matchId);

    if (!context) {
      return res.status(404).json({
        error: "Match not found",
      });
    }

    const answer = await answerMatchQuestion(
      question.trim(),
      context
    );

    return res.status(200).json({
      matchId,
      question: question.trim(),
      answer,
      generatedAt: new Date().toISOString(),
      dataSource: "PostgreSQL match data",
    });
  } catch (error) {
    console.error("Ask Match error:", error.stack || error);

    return res.status(503).json({
      error: "Ask Match is temporarily unavailable",
    });
  }
};
