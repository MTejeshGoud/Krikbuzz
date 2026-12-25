
import { pool } from "../config/database.js";

const BUCKETS = ["0-5", "6-10", "11+"];

const getBucket = (runs) => {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
};

const getPoints = (predictedBucket, actualBucket) => {
  const predictedIndex = BUCKETS.indexOf(predictedBucket);
  const actualIndex = BUCKETS.indexOf(actualBucket);

  if (predictedIndex === actualIndex) return 10;

  if (Math.abs(predictedIndex - actualIndex) === 1) {
    return 3;
  }

  return 0;
};

export const scoreCompletedOvers = async (
  inningsId,
  { forceComplete = false } = {}
) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Serialize scoring for this innings.
    const inningsResult = await client.query(
      `SELECT id, match_id, innings_number, wickets
       FROM innings
       WHERE id = $1
       FOR UPDATE`,
      [inningsId]
    );

    if (inningsResult.rowCount === 0) {
      throw new Error("Innings not found");
    }

    const innings = inningsResult.rows[0];
    // forceComplete is used when an innings ends without 10 wickets
    // (for example the chase is won mid-over), so the last partial over
    // is scored as well.
    const inningsEnded =
      Number(innings.wickets) >= 10 || forceComplete;

    // An over is complete after six legal balls.
    // If the innings ends early, its final partial over is also complete.
    const oversResult = await client.query(
      `SELECT
         over_number,
         SUM(total_runs)::int AS actual_runs,
         SUM(legal_ball::int)::int AS legal_balls
       FROM balls
       WHERE innings_id = $1
       GROUP BY over_number
       HAVING
         SUM(legal_ball::int) >= 6
         OR $2::boolean = TRUE
       ORDER BY over_number`,
      [inningsId, inningsEnded]
    );

    let newlyScored = 0;

    for (const over of oversResult.rows) {
      const actualBucket = getBucket(Number(over.actual_runs));

      const predictionsResult = await client.query(
        `SELECT id, user_id, match_id, predicted_bucket
         FROM predictions
         WHERE match_id = $1
           AND innings_number = $2
           AND over_number = $3`,
        [
          innings.match_id,
          innings.innings_number,
          over.over_number,
        ]
      );

      for (const prediction of predictionsResult.rows) {
        const points = getPoints(
          prediction.predicted_bucket,
          actualBucket
        );

        const insertResult = await client.query(
          `INSERT INTO prediction_scores (
             prediction_id,
             user_id,
             match_id,
             actual_bucket,
             points
           )
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (prediction_id) DO NOTHING`,
          [
            prediction.id,
            prediction.user_id,
            prediction.match_id,
            actualBucket,
            points,
          ]
        );

        newlyScored += insertResult.rowCount;
      }
    }

    await client.query("COMMIT");

    return {
      inningsId: Number(inningsId),
      completedOvers: oversResult.rowCount,
      newlyScored,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const getMatchLeaderboard = async (matchId) => {
  const result = await pool.query(
    `SELECT
       u.id AS user_id,
       u.username,
       COALESCE(SUM(ps.points), 0)::int AS total_points,
       COUNT(ps.id)::int AS predictions_scored,
       COUNT(ps.id) FILTER (
         WHERE ps.points = 10
       )::int AS exact_predictions,
       COUNT(ps.id) FILTER (
         WHERE ps.points = 3
       )::int AS adjacent_predictions
     FROM users u
     INNER JOIN prediction_scores ps
       ON ps.user_id = u.id
     WHERE ps.match_id = $1
     GROUP BY u.id, u.username
     ORDER BY
       total_points DESC,
       exact_predictions DESC,
       u.username ASC`,
    [matchId]
  );

  return result.rows.map((row, index) => ({
    rank: index + 1,
    userId: row.user_id,
    username: row.username,
    totalPoints: row.total_points,
    predictionsScored: row.predictions_scored,
    exactPredictions: row.exact_predictions,
    adjacentPredictions: row.adjacent_predictions,
  }));
};
