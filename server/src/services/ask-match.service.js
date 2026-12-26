import { pool } from "../config/database.js";

const numericInnings = (row) => {
  const legalBalls = Number(row.legal_balls || 0);
  const totalRuns = Number(row.total_runs || 0);
  return {
    ...row,
    total_runs: totalRuns,
    wickets: Number(row.wickets || 0),
    legal_balls: legalBalls,
    extras: Number(row.extras || 0),
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    run_rate: legalBalls > 0
      ? Number((totalRuns / (legalBalls / 6)).toFixed(2))
      : 0,
  };
};

export const getMatchContext = async (matchId) => {
  // Keep the required match and innings reads separate from optional
  // analytics so one optional query cannot make Ask Match unavailable.
  const matchResult = await pool.query(
    `SELECT id, team_a, team_b, venue, match_type, status, winner
     FROM matches WHERE id = $1`,
    [matchId]
  );
  if (!matchResult.rowCount) return null;

  const inningsResult = await pool.query(
    `SELECT id, innings_number, batting_team, total_runs, wickets,
            legal_balls, extras
     FROM innings
     WHERE match_id = $1
     ORDER BY innings_number`,
    [matchId]
  );
  const innings = inningsResult.rows.map(numericInnings);

  let recentBalls = [];
  let topScorers = [];
  let topWicketTakers = [];

  try {
    const result = await pool.query(
      `SELECT seq, over_number, delivery_number, batter, bowler,
              batter_runs, extra_runs, total_runs, extra_type,
              is_wicket, wicket_type, dismissed_player
       FROM balls WHERE match_id = $1
       ORDER BY seq DESC LIMIT 12`,
      [matchId]
    );
    recentBalls = result.rows.reverse();
  } catch (error) {
    console.warn("Ask Match recent-ball context unavailable:", error.message);
  }

  try {
    const result = await pool.query(
      `SELECT batter, SUM(batter_runs)::int AS runs
       FROM balls
       WHERE match_id = $1 AND batter IS NOT NULL
       GROUP BY batter
       ORDER BY runs DESC, batter ASC
       LIMIT 5`,
      [matchId]
    );
    topScorers = result.rows;
  } catch (error) {
    console.warn("Ask Match batter statistics unavailable:", error.message);
  }

  try {
    const result = await pool.query(
      `SELECT bowler, COUNT(*)::int AS wickets
       FROM balls
       WHERE match_id = $1 AND is_wicket = TRUE AND bowler IS NOT NULL
       GROUP BY bowler
       ORDER BY wickets DESC, bowler ASC
       LIMIT 5`,
      [matchId]
    );
    topWicketTakers = result.rows;
  } catch (error) {
    console.warn("Ask Match bowler statistics unavailable:", error.message);
  }

  const firstInnings = innings[0] || null;
  const currentInnings = innings.at(-1) || null;
  let chase = null;
  if (innings.length >= 2 && firstInnings && currentInnings) {
    const target = firstInnings.total_runs + 1;
    chase = {
      target,
      runs_needed: Math.max(0, target - currentInnings.total_runs),
      wickets_remaining: Math.max(0, 10 - currentInnings.wickets),
    };
  }

  return {
    match: matchResult.rows[0],
    innings,
    current_innings: currentInnings,
    chase,
    recent_balls: recentBalls,
    top_scorers: topScorers,
    top_wicket_takers: topWicketTakers.map((item) => ({
      bowler: item.bowler,
      wickets: Number(item.wickets),
    })),
  };
};
