
import { pool } from "../config/database.js";

export const getMissedBalls = async (matchId, since) => {
  const query = `
    WITH sequenced AS (
      SELECT
        b.*,

        SUM(b.total_runs) OVER (
          PARTITION BY b.innings_id
          ORDER BY b.seq
          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) AS running_total_runs,

        SUM(b.is_wicket::int) OVER (
          PARTITION BY b.innings_id
          ORDER BY b.seq
          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) AS running_wickets,

        SUM(b.legal_ball::int) OVER (
          PARTITION BY b.innings_id
          ORDER BY b.seq
          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) AS running_legal_balls,

        SUM(b.extra_runs) OVER (
          PARTITION BY b.innings_id
          ORDER BY b.seq
          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) AS running_extras

      FROM balls b
      WHERE b.match_id = $1
    )

    SELECT
      to_jsonb(s) - ARRAY[
        'running_total_runs',
        'running_wickets',
        'running_legal_balls',
        'running_extras'
      ] AS ball,

      i.id AS innings_id,
      i.match_id,
      i.innings_number,
      i.batting_team,

      s.running_total_runs AS total_runs,
      s.running_wickets AS wickets,
      s.running_legal_balls AS legal_balls,
      s.running_extras AS extras

    FROM sequenced s

    JOIN innings i
      ON i.id = s.innings_id

    WHERE s.seq > $2

    ORDER BY s.seq ASC
  `;

  const result = await pool.query(query, [
    matchId,
    since,
  ]);

  return result.rows.map((row) => ({
    type: "ball",
    matchId: Number(matchId),
    seq: Number(row.ball.seq),
    replay: true,
    ball: row.ball,
    innings: {
      id: row.innings_id,
      match_id: row.match_id,
      innings_number: row.innings_number,
      batting_team: row.batting_team,
      total_runs: row.total_runs,
      wickets: row.wickets,
      legal_balls: row.legal_balls,
      extras: row.extras,
    },
  }));
};

export const getBallsAfterSeq = async (matchId, since) => {
  const result = await pool.query(
    `SELECT *
     FROM balls
     WHERE match_id = $1
       AND seq > $2
     ORDER BY seq ASC`,
    [matchId, since]
  );

  return result.rows;
};
