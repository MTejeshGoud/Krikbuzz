
import {
  getMatchLeaderboard,
} from "../services/prediction-scoring.service.js";

export const fetchMatchLeaderboard = async (req, res) => {
  try {
    const { matchId } = req.params;

    if (
      !/^\d+$/.test(String(matchId)) ||
      !Number.isSafeInteger(Number(matchId)) ||
      Number(matchId) <= 0
    ) {
      return res.status(400).json({
        error: "Invalid match ID",
      });
    }

    const leaderboard = await getMatchLeaderboard(
      Number(matchId)
    );

    return res.status(200).json({
      matchId: Number(matchId),
      totalParticipants: leaderboard.length,
      leaderboard,
    });
  } catch (error) {
    console.error("Leaderboard error:", error);

    return res.status(500).json({
      error: "Failed to fetch leaderboard",
    });
  }
};
