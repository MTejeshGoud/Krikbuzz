
import { pool } from "../config/database.js";
import { eventBus } from "../realtime/eventBus.js";

export const saveCommentary = async ({
  matchId,
  inningsId,
  ballSeq,
  commentary,
  commentaryType,
}) => {
  const result = await pool.query(
    `INSERT INTO commentaries (
       match_id,
       innings_id,
       ball_seq,
       commentary,
       commentary_type
     )
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (match_id, ball_seq) DO NOTHING
     RETURNING
       id,
       match_id,
       innings_id,
       ball_seq,
       commentary,
       commentary_type,
       created_at`,
    [
      matchId,
      inningsId,
      ballSeq,
      commentary,
      commentaryType,
    ]
  );

  if (result.rowCount === 0) {
    return null;
  }

  const savedCommentary = result.rows[0];

  eventBus.emit("commentary:generated", {
    type: "commentary",
    matchId: Number(matchId),
    commentary: savedCommentary,
  });

  return savedCommentary;
};

export const getMatchCommentaries = async ({
  matchId,
  limit = 50,
}) => {
  const result = await pool.query(
    `SELECT
       id,
       match_id,
       innings_id,
       ball_seq,
       commentary,
       commentary_type,
       created_at
     FROM commentaries
     WHERE match_id = $1
     ORDER BY ball_seq DESC
     LIMIT $2`,
    [matchId, limit]
  );

  return result.rows.reverse();
};
