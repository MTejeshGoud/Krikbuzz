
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

    // The current over is zero-based:
    // legal_balls 0-5 => over 0
    // legal_balls 6-11 => over 1
    const currentOver = Math.floor(
      Number(innings.legal_balls) / 6
    );

    if (Number(overNumber) !== currentOver) {
      const error = new Error(
        `You can only predict the current upcoming over (${currentOver})`
      );
      error.statusCode = 400;
      throw error;
    }

    // Any delivery locks the over, including wides and no-balls.
    const deliveryResult = await client.query(
      `SELECT 1
       FROM balls
       WHERE innings_id = $1
         AND over_number = $2
       LIMIT 1`,
      [innings.id, overNumber]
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
