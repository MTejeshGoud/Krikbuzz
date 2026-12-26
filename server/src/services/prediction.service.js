
import { pool } from "../config/database.js";

const VALID_BUCKETS = ["0-5", "6-10", "11+"];

export const createPrediction = async ({
  userId,
  matchId,
  inningsNumber,
  overNumber,
  predictedBucket,
}) => {
  if (!VALID_BUCKETS.includes(predictedBucket)) {
    const error = new Error("Invalid prediction bucket");
    error.statusCode = 400;
    throw error;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the match first, following the same lock order
    // as the cricket scoring service.
    const matchResult = await client.query(
      `SELECT id, status
       FROM matches
       WHERE id = $1
       FOR UPDATE`,
      [matchId]
    );

    if (matchResult.rowCount === 0) {
      const error = new Error("Match not found");
      error.statusCode = 404;
      throw error;
    }

    if (matchResult.rows[0].status !== "live") {
      const error = new Error("Predictions are available only during live matches");
      error.statusCode = 400;
      throw error;
    }

    const inningsResult = await client.query(
      `SELECT id, innings_number, legal_balls
       FROM innings
       WHERE match_id = $1
         AND innings_number = $2
       FOR UPDATE`,
      [matchId, inningsNumber]
    );

    if (inningsResult.rowCount === 0) {
      const error = new Error("Innings not found");
      error.statusCode = 404;
      throw error;
    }

    const innings = inningsResult.rows[0];

    // Over numbers are zero-based. If the current over has already
    // received a delivery (including a wide/no-ball), predictions move
    // to the next over rather than leaving the feature unusable mid-over.
    const currentOver = Math.floor(Number(innings.legal_balls) / 6);
    const currentOverStarted = await client.query(
      `SELECT 1
       FROM balls
       WHERE innings_id = $1 AND over_number = $2
       LIMIT 1`,
      [innings.id, currentOver]
    );
    const upcomingOver = currentOverStarted.rowCount > 0
      ? currentOver + 1
      : currentOver;

    if (Number(overNumber) !== upcomingOver) {
      const error = new Error(
        `The next available prediction is for over ${upcomingOver + 1}`
      );
      error.statusCode = 400;
      throw error;
    }

    // Defensive check: never accept a prediction after the target over
    // itself has started.
    const deliveryResult = await client.query(
      `SELECT 1
       FROM balls
       WHERE innings_id = $1 AND over_number = $2
       LIMIT 1`,
      [innings.id, upcomingOver]
    );

    if (deliveryResult.rowCount > 0) {
      const error = new Error(
        "Predictions for this over are locked because a delivery has already started"
      );
      error.statusCode = 409;
      throw error;
    }

    const insertResult = await client.query(
      `INSERT INTO predictions (
         user_id,
         match_id,
         innings_number,
         over_number,
         predicted_bucket
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING
         id,
         user_id,
         match_id,
         innings_number,
         over_number,
         predicted_bucket,
         created_at`,
      [
        userId,
        matchId,
        inningsNumber,
        overNumber,
        predictedBucket,
      ]
    );

    await client.query("COMMIT");

    return insertResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");

    if (error.code === "23505") {
      const duplicateError = new Error(
        "You have already submitted a prediction for this over"
      );
      duplicateError.statusCode = 409;
      throw duplicateError;
    }

    throw error;
  } finally {
    client.release();
  }
};

export const getPredictionDistribution = async ({
  matchId,
  inningsNumber,
  overNumber,
}) => {
  const result = await pool.query(
    `SELECT
       predicted_bucket,
       COUNT(*)::int AS prediction_count
     FROM predictions
     WHERE match_id = $1
       AND innings_number = $2
       AND over_number = $3
     GROUP BY predicted_bucket`,
    [matchId, inningsNumber, overNumber]
  );

  const counts = {
    "0-5": 0,
    "6-10": 0,
    "11+": 0,
  };

  for (const row of result.rows) {
    counts[row.predicted_bucket] = row.prediction_count;
  }

  const total = Object.values(counts).reduce(
    (sum, count) => sum + count,
    0
  );

  return {
    matchId: Number(matchId),
    inningsNumber: Number(inningsNumber),
    overNumber: Number(overNumber),
    totalPredictions: total,
    distribution: Object.entries(counts).map(
      ([bucket, count]) => ({
        bucket,
        count,
        percentage:
          total === 0
            ? 0
            : Number(((count / total) * 100).toFixed(2)),
      })
    ),
  };
};


// Return the authenticated user's predictions and their scored outcome.
export const getMyPredictions = async ({ userId, matchId }) => {
  const result = await pool.query(
    `SELECT
       p.id,
       p.match_id,
       p.innings_number,
       p.over_number,
       p.predicted_bucket,
       p.created_at,
       ps.actual_bucket,
       ps.points,
       ps.scored_at,
       CASE WHEN ps.id IS NULL THEN 'pending' ELSE 'scored' END AS result_status
     FROM predictions p
     LEFT JOIN prediction_scores ps ON ps.prediction_id = p.id
     WHERE p.user_id = $1 AND p.match_id = $2
     ORDER BY p.innings_number DESC, p.over_number DESC`,
    [userId, matchId]
  );
  return result.rows;
};
