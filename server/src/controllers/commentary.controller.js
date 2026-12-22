
import {
  getMatchCommentaries,
} from "../services/commentary.service.js";

export const fetchCommentaries = async (req, res) => {
  try {
    const { matchId } = req.params;
    const requestedLimit = req.query.limit ?? "50";

    if (
      !/^\d+$/.test(String(matchId)) ||
      !Number.isSafeInteger(Number(matchId)) ||
      Number(matchId) <= 0
    ) {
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

    const commentaries = await getMatchCommentaries({
      matchId: Number(matchId),
      limit: Number(requestedLimit),
    });

    return res.status(200).json({
      matchId: Number(matchId),
      count: commentaries.length,
      commentaries,
    });
  } catch (error) {
    console.error("Commentary history error:", error);

    return res.status(500).json({
      error: "Failed to fetch commentary",
    });
  }
};
