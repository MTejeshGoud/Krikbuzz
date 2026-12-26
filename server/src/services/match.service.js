
import { pool } from "../config/database.js";

export const getAllMatches = async ({ status, limit, offset }) => {
  const values = [];
  const conditions = [];

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }

  values.push(limit);
  const limitPosition = values.length;

  values.push(offset);
  const offsetPosition = values.length;

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const query = `
    SELECT
      id,
      external_id,
      team_a,
      team_b,
      venue,
      match_type,
      status,
      winner,
      started_at,
      completed_at,
      created_at,
      (
        SELECT
          i.total_runs::text || '/' || i.wickets::text ||
          ' (' || (i.legal_balls / 6)::text || '.' || (i.legal_balls % 6)::text || ')'
        FROM innings i
        WHERE i.match_id = matches.id AND i.batting_team = matches.team_a
        ORDER BY i.innings_number DESC
        LIMIT 1
      ) AS team_a_score,
      (
        SELECT
          i.total_runs::text || '/' || i.wickets::text ||
          ' (' || (i.legal_balls / 6)::text || '.' || (i.legal_balls % 6)::text || ')'
        FROM innings i
        WHERE i.match_id = matches.id AND i.batting_team = matches.team_b
        ORDER BY i.innings_number DESC
        LIMIT 1
      ) AS team_b_score,
      CASE
        WHEN status = 'completed' AND winner IS NOT NULL
          THEN winner || ' won'
        WHEN status = 'completed'
          THEN 'Match tied'
        ELSE NULL
      END AS result
    FROM matches
    ${whereClause}
    ORDER BY
      CASE status
        WHEN 'live' THEN 1
        WHEN 'upcoming' THEN 2
        WHEN 'completed' THEN 3
        ELSE 4
      END,
      created_at DESC
    LIMIT $${limitPosition}
    OFFSET $${offsetPosition}
  `;

  const result = await pool.query(query, values);

  return result.rows;
};

export const getMatchById = async (matchId) => {
  const query = `
    SELECT
      id,
      external_id,
      team_a,
      team_b,
      venue,
      match_type,
      status,
      winner,
      started_at,
      completed_at,
      created_at
    FROM matches
    WHERE id = $1
  `;

  const result = await pool.query(query, [matchId]);

  return result.rows[0] || null;
};

export const createMatch = async ({
  externalId,
  teamA,
  teamB,
  venue,
  matchType,
  status,
}) => {
  const query = `
    INSERT INTO matches (
      external_id,
      team_a,
      team_b,
      venue,
      match_type,
      status
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *
  `;

  const result = await pool.query(query, [
    externalId || null,
    teamA,
    teamB,
    venue || null,
    matchType,
    status || "upcoming",
  ]);

  return result.rows[0];
};
