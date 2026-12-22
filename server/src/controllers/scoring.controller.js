
import {
  createInnings,
  recordBall,
  getScorecard,
  getBalls,
} from "../services/scoring.service.js";
import {
  getBallsAfterSeq,
} from "../services/replay.service.js";

const handleError = (res, error, message) => {
  console.error(message, error);

  return res.status(error.statusCode || 500).json({
    error:
      error.statusCode
        ? error.message
        : message,
  });
};

export const startInnings = async (req, res) => {
  try {
    const matchId = req.params.matchId;
    const { inningsNumber, battingTeam } = req.body;

    if (
      !Number.isInteger(inningsNumber) ||
      inningsNumber < 1 ||
      inningsNumber > 4 ||
      typeof battingTeam !== "string" ||
      !battingTeam.trim()
    ) {
      return res.status(400).json({
        error: "Invalid innings details",
      });
    }

    const innings = await createInnings({
      matchId,
      inningsNumber,
      battingTeam: battingTeam.trim(),
    });

    return res.status(201).json({
      message: "Innings started",
      innings,
    });

  } catch (error) {
    return handleError(res, error, "Failed to start innings");
  }
};

export const addBall = async (req, res) => {
  try {
    const matchId = req.params.matchId;

    const {
      inningsId,
      batter,
      bowler,
      batterRuns,
      extraRuns = 0,
      extraType = null,
      isWicket = false,
      wicketType = null,
      dismissedPlayer = null,
    } = req.body;

    if (
      !/^[1-9]\d*$/.test(String(inningsId)) ||
      typeof batter !== "string" ||
      !batter.trim() ||
      typeof bowler !== "string" ||
      !bowler.trim() ||
      batter.trim().length > 100 ||
      bowler.trim().length > 100 ||
      !Number.isInteger(batterRuns) ||
      batterRuns < 0 ||
      batterRuns > 6 ||
      !Number.isInteger(extraRuns) ||
      extraRuns < 0 ||
      extraRuns > 100 ||
      typeof isWicket !== "boolean"
    ) {
      return res.status(400).json({
        error: "Invalid ball details",
      });
    }

    const validExtras = [
      "wide",
      "no_ball",
      "bye",
      "leg_bye",
    ];

    const validWickets = [
      "bowled",
      "caught",
      "lbw",
      "run_out",
      "stumped",
      "hit_wicket",
      "obstructing_field",
      "hit_the_ball_twice",
    ];

    if (
      extraType !== null &&
      !validExtras.includes(extraType)
    ) {
      return res.status(400).json({
        error: "Invalid extra type",
      });
    }

    if (
      extraType === null &&
      extraRuns !== 0
    ) {
      return res.status(400).json({
        error: "Extra runs require an extra type",
      });
    }

    if (
      ["wide", "no_ball"].includes(extraType) &&
      extraRuns < 1
    ) {
      return res.status(400).json({
        error: "Wide and no-ball deliveries require at least one extra run",
      });
    }

    if (
      ["bye", "leg_bye"].includes(extraType) &&
      (extraRuns < 1 || batterRuns !== 0)
    ) {
      return res.status(400).json({
        error: "Invalid bye or leg-bye runs",
      });
    }

    if (extraType === "wide" && batterRuns !== 0) {
      return res.status(400).json({
        error: "Wide deliveries cannot have batter runs",
      });
    }

    if (
      isWicket &&
      (
        !validWickets.includes(wicketType) ||
        typeof dismissedPlayer !== "string" ||
        !dismissedPlayer.trim() ||
        dismissedPlayer.trim().length > 100
      )
    ) {
      return res.status(400).json({
        error: "Valid wicket type and dismissed player are required",
      });
    }

    if (!isWicket && (wicketType || dismissedPlayer)) {
      return res.status(400).json({
        error: "Wicket details supplied without a wicket",
      });
    }

    if (
      extraType === "no_ball" &&
      isWicket &&
      !["run_out", "obstructing_field", "hit_the_ball_twice"].includes(wicketType)
    ) {
      return res.status(400).json({
        error: "This dismissal is not valid on a no-ball",
      });
    }

    if (
      extraType === "wide" &&
      isWicket &&
      !["run_out", "stumped", "obstructing_field", "hit_the_ball_twice"].includes(wicketType)
    ) {
      return res.status(400).json({
        error: "This dismissal is not valid on a wide",
      });
    }

    const result = await recordBall({
      matchId,
      inningsId,
      batter: batter.trim(),
      bowler: bowler.trim(),
      batterRuns,
      extraRuns,
      extraType,
      isWicket,
      wicketType,
      dismissedPlayer: dismissedPlayer?.trim() || null,
    });

    return res.status(201).json({
      message: "Ball recorded successfully",
      ...result,
    });

  } catch (error) {
    return handleError(res, error, "Failed to record ball");
  }
};

export const fetchScorecard = async (req, res) => {
  try {
    const scorecard = await getScorecard(req.params.matchId);

    return res.status(200).json({
      scorecard,
    });

  } catch (error) {
    return handleError(res, error, "Failed to retrieve scorecard");
  }
};


export const fetchBalls = async (req, res) => {
  try {
    const matchId = req.params.matchId;
    const sinceParam = req.query.since ?? "0";

    if (
      !/^[1-9]\d*$/.test(matchId) ||
      !/^\d+$/.test(String(sinceParam))
    ) {
      return res.status(400).json({
        error: "Invalid match ID or sequence number",
      });
    }

    const since = Number(sinceParam);

    if (!Number.isSafeInteger(since)) {
      return res.status(400).json({
        error: "Invalid sequence number",
      });
    }

    const balls = await getBallsAfterSeq(
      matchId,
      since
    );

    return res.status(200).json({
      matchId: Number(matchId),
      since,
      count: balls.length,
      balls,
    });

  } catch (error) {
    console.error("Fetch balls error:", error);

    return res.status(500).json({
      error: "Failed to retrieve ball history",
    });
  }
};
