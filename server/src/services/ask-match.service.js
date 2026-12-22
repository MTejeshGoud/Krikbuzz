
import { pool } from "../config/database.js";

export const getMatchContext = async (matchId) => {
  const matchResult = await pool.query(
    `
    SELECT
      id,
      team_a,
      team_b,
      venue,
      match_type,
      status,
      winner
    FROM matches
    WHERE id = $1
    `,
    [matchId]
  );

  if (matchResult.rowCount === 0) {
    return null;
  }

  const inningsResult = await pool.query(
    `
    SELECT
      id,
      innings_number,
      batting_team,
      total_runs,
      wickets,
      legal_balls,
      extras
    FROM innings
    WHERE match_id = $1
    ORDER BY innings_number
    `,
    [matchId]
  );

  const innings = inningsResult.rows.map((item) => {
    const legalBalls = Number(item.legal_balls);
    const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

    const runRate =
      legalBalls > 0
        ? Number(
            (Number(item.total_runs) / (legalBalls / 6)).toFixed(2)
          )
        : 0;

    return {
      ...item,
      total_runs: Number(item.total_runs),
      wickets: Number(item.wickets),
      legal_balls: legalBalls,
      extras: Number(item.extras),
      overs,
      run_rate: runRate,
    };
  });

  const recentBallsResult = await pool.query(
    `
    SELECT
      seq,
      over_number,
      delivery_number,
      batter,
      bowler,
      batter_runs,
      extra_runs,
      total_runs,
      extra_type,
      is_wicket,
      wicket_type,
      dismissed_player
    FROM balls
    WHERE match_id = $1
    ORDER BY seq DESC
    LIMIT 12
    `,
    [matchId]
  );

  const wicketTakersResult = await pool.query(
    `
    SELECT
      bowler,
      COUNT(*) FILTER (WHERE is_wicket = TRUE) AS wickets
    FROM balls
    WHERE match_id = $1
      AND is_wicket = TRUE
      AND bowler IS NOT NULL
    GROUP BY bowler
    ORDER BY wickets DESC, bowler ASC
    LIMIT 5
    `,
    [matchId]
  );

  const topScorersResult = await pool.query(
    `
    SELECT
      batter,
      SUM(batter_runs) AS runs
    FROM balls
    WHERE match_id = $1
      AND batter IS NOT NULL
    GROUP BY batter
    ORDER BY runs DESC, batter ASC
    LIMIT 5
    `,
    [matchId]
  );

  const latestInnings = innings.at(-1) ?? null;
  const firstInnings = innings[0] ?? null;

  let chase = null;

  if (
    innings.length >= 2 &&
    firstInnings &&
    latestInnings
  ) {
    const target = firstInnings.total_runs + 1;

    chase = {
      target,
      runs_needed: Math.max(
        0,
        target - latestInnings.total_runs
      ),
      wickets_remaining: Math.max(
        0,
        10 - latestInnings.wickets
      ),
    };
  }

  return {
    match: matchResult.rows[0],
    innings,
    current_innings: latestInnings,
    chase,
    recent_balls: recentBallsResult.rows.reverse(),
    top_wicket_takers: wicketTakersResult.rows.map((item) => ({
      bowler: item.bowler,
      wickets: Number(item.wickets),
    })),
    top_scorers: topScorersResult.rows.map((item) => ({
      batter: item.batter,
      runs: Number(item.runs),
    })),
  };
};
