
import { pool } from "../config/database.js";
import { eventBus } from "../realtime/eventBus.js";
import { scoreCompletedOvers } from "./prediction-scoring.service.js";


const WICKET_TYPES = [
  "bowled",
  "caught",
  "lbw",
  "run_out",
  "stumped",
  "hit_wicket",
  "obstructing_field",
  "hit_the_ball_twice",
];

const EXTRA_TYPES = [
  "wide",
  "no_ball",
  "bye",
  "leg_bye",
];

const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

// Create an innings
export const createInnings = async ({
  matchId,
  inningsNumber,
  battingTeam,
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const matchResult = await client.query(
      `SELECT id, team_a, team_b, status
       FROM matches
       WHERE id = $1
       FOR UPDATE`,
      [matchId]
    );

    if (matchResult.rows.length === 0) {
      fail("Match not found", 404);
    }

    const match = matchResult.rows[0];

    if (match.status === "completed" ||
        match.status === "abandoned") {
      fail("Cannot create innings for this match", 409);
    }

    if (
      battingTeam !== match.team_a &&
      battingTeam !== match.team_b
    ) {
      fail("Batting team must belong to this match");
    }

    const previous = await client.query(
      `SELECT COALESCE(MAX(innings_number), 0) AS last_innings
       FROM innings
       WHERE match_id = $1`,
      [matchId]
    );

    const expectedNumber =
      Number(previous.rows[0].last_innings) + 1;

    if (
      inningsNumber !== expectedNumber ||
      inningsNumber > 4
    ) {
      fail(
        `Next innings number must be ${expectedNumber}`,
        409
      );
    }

    const result = await client.query(
      `INSERT INTO innings (
        match_id,
        innings_number,
        batting_team
      )
      VALUES ($1, $2, $3)
      RETURNING *`,
      [matchId, inningsNumber, battingTeam]
    );

    if (match.status === "upcoming") {
      await client.query(
        `UPDATE matches
         SET status = 'live',
             started_at = COALESCE(started_at, NOW())
         WHERE id = $1`,
        [matchId]
      );
    }

    await client.query("COMMIT");
    try {
  const scoringResult = await scoreCompletedOvers(
    response.innings.id
  );

  if (scoringResult.newlyScored > 0) {
    console.log(
      `Prediction scoring completed: ${scoringResult.newlyScored} new scores`
    );
  }
} catch (scoringError) {
  // The ball is already committed. Do not report the ball
  // as failed just because prediction scoring encountered an error.
  console.error(
    "Prediction scoring failed:",
    scoringError.message
  );
}

    return result.rows[0];

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
};

// Record one delivery
export const recordBall = async ({
  matchId,
  inningsId,
  batter,
  bowler,
  batterRuns,
  extraRuns,
  extraType,
  isWicket,
  wicketType,
  dismissedPlayer,
}) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock match to serialize ball sequence allocation
    const matchResult = await client.query(
      `SELECT id, status
       FROM matches
       WHERE id = $1
       FOR UPDATE`,
      [matchId]
    );

    if (matchResult.rows.length === 0) {
      fail("Match not found", 404);
    }

    if (matchResult.rows[0].status !== "live") {
      fail("Match is not currently live", 409);
    }

    // Lock innings to prevent concurrent score updates
    const inningsResult = await client.query(
      `SELECT *
       FROM innings
       WHERE id = $1 AND match_id = $2
       FOR UPDATE`,
      [inningsId, matchId]
    );

    if (inningsResult.rows.length === 0) {
      fail("Innings not found", 404);
    }

    const innings = inningsResult.rows[0];

    if (Number(innings.wickets) >= 10) {
      fail("All 10 wickets have fallen", 409);
    }

    // Determine legal delivery
    const legalBall = extraType !== "wide" &&
                      extraType !== "no_ball";

    const totalRuns = batterRuns + extraRuns;

    // Determine the current over
    const currentOver = Math.floor(
      Number(innings.legal_balls) / 6
    );

    // Count physical deliveries in this over
    const deliveryResult = await client.query(
      `SELECT COUNT(*) AS delivery_count
       FROM balls
       WHERE innings_id = $1
         AND over_number = $2`,
      [inningsId, currentOver]
    );

    const deliveryNumber =
      Number(deliveryResult.rows[0].delivery_count) + 1;

    // Allocate match-wide sequence number
    const seqResult = await client.query(
      `SELECT COALESCE(MAX(seq), 0) + 1 AS next_seq
       FROM balls
       WHERE match_id = $1`,
      [matchId]
    );

    const seq = Number(seqResult.rows[0].next_seq);

    // Insert ball event
    const ballResult = await client.query(
      `INSERT INTO balls (
        match_id,
        innings_id,
        seq,
        over_number,
        delivery_number,
        batter,
        bowler,
        batter_runs,
        extra_runs,
        total_runs,
        extra_type,
        legal_ball,
        is_wicket,
        wicket_type,
        dismissed_player
      )
      VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15
      )
      RETURNING *`,
      [
        matchId,
        inningsId,
        seq,
        currentOver,
        deliveryNumber,
        batter,
        bowler,
        batterRuns,
        extraRuns,
        totalRuns,
        extraType,
        legalBall,
        isWicket,
        wicketType,
        dismissedPlayer,
      ]
    );

    // Update innings totals
    const updatedResult = await client.query(
      `UPDATE innings
       SET total_runs = total_runs + $1,
           wickets = wickets + $2,
           legal_balls = legal_balls + $3,
           extras = extras + $4
       WHERE id = $5
       RETURNING *`,
      [
        totalRuns,
        isWicket ? 1 : 0,
        legalBall ? 1 : 0,
        extraRuns,
        inningsId,
      ]
    );

    await client.query("COMMIT");

const response = {
  ball: ballResult.rows[0],
  innings: updatedResult.rows[0],
};

// Publish only after the database transaction commits.
eventBus.emit("ball:recorded", {
  matchId: Number(matchId),
  seq: Number(response.ball.seq),
  ball: response.ball,
  innings: response.innings,
});

return response;

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
};

// Get innings and current scorecard
export const getScorecard = async (matchId) => {
  const result = await pool.query(
    `SELECT
       id,
       match_id,
       innings_number,
       batting_team,
       total_runs,
       wickets,
       legal_balls,
       extras
     FROM innings
     WHERE match_id = $1
     ORDER BY innings_number`,
    [matchId]
  );

  return result.rows.map((innings) => ({
    ...innings,
    overs:
      `${Math.floor(Number(innings.legal_balls) / 6)}.` +
      `${Number(innings.legal_balls) % 6}`,
  }));
};

// Get ball-by-ball history
export const getBalls = async (matchId, inningsId) => {
  const result = await pool.query(
    `SELECT *
     FROM balls
     WHERE match_id = $1
       AND innings_id = $2
     ORDER BY seq ASC`,
    [matchId, inningsId]
  );

  return result.rows;
};
