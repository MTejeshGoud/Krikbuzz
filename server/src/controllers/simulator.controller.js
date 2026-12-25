import {
  advanceMatch,
  readSimulatorConfig,
} from "../services/simulator.service.js";
import { getScorecard } from "../services/scoring.service.js";

const MAX_BALLS_PER_REQUEST = 60;

// Admin only: bowl `count` simulated balls on a match right now.
export const simulateBalls = async (req, res) => {
  try {
    const { matchId } = req.params;

    if (!/^[1-9]\d*$/.test(String(matchId))) {
      return res.status(400).json({ error: "Invalid match ID" });
    }

    const rawCount = req.body?.count ?? 1;

    if (
      !/^\d+$/.test(String(rawCount)) ||
      Number(rawCount) < 1 ||
      Number(rawCount) > MAX_BALLS_PER_REQUEST
    ) {
      return res.status(400).json({
        error: `count must be a whole number from 1 to ${MAX_BALLS_PER_REQUEST}`,
      });
    }

    const count = Number(rawCount);
    const { maxOvers } = readSimulatorConfig();

    let bowled = 0;
    let lastBall = null;
    const events = [];

    for (let i = 0; i < count; i += 1) {
      const outcome = await advanceMatch(Number(matchId), { maxOvers });

      if (outcome.ball) {
        bowled += 1;
        lastBall = outcome.ball;
      }

      if (outcome.event) {
        events.push({
          event: outcome.event,
          reason: outcome.reason,
          result: outcome.result?.summary,
        });
      }

      if (outcome.event === "match_end") break;
    }

    return res.status(200).json({
      message: `Simulated ${bowled} ball(s)`,
      requested: count,
      bowled,
      lastSeq: lastBall ? Number(lastBall.seq) : null,
      events,
      scorecard: await getScorecard(Number(matchId)),
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ error: error.message });
    }

    console.error("Simulate error:", error);
    return res.status(500).json({ error: "Failed to simulate balls" });
  }
};
