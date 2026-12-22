
import { pool } from "../config/database.js";
import { eventBus } from "../realtime/eventBus.js";

export const createChatMessage = async ({
  userId,
  matchId,
  message,
}) => {
  // Confirm that the match exists.
  const matchResult = await pool.query(
    `SELECT id FROM matches WHERE id = $1`,
    [matchId]
  );

  if (matchResult.rowCount === 0) {
    const error = new Error("Match not found");
    error.statusCode = 404;
    throw error;
  }

  const insertResult = await pool.query(
    `INSERT INTO chat_messages (
       user_id,
       match_id,
       message,
       moderation_status
     )
     VALUES ($1, $2, $3, 'approved')
     RETURNING id, user_id, match_id, message,
               moderation_status, created_at`,
    [userId, matchId, message]
  );

  const messageResult = await pool.query(
    `SELECT
       cm.id,
       cm.user_id,
       cm.match_id,
       cm.message,
       cm.moderation_status,
       cm.created_at,
       u.username
     FROM chat_messages cm
     JOIN users u ON u.id = cm.user_id
     WHERE cm.id = $1`,
    [insertResult.rows[0].id]
  );

  const chatMessage = messageResult.rows[0];

  // Publish only after PostgreSQL has persisted the message.
  eventBus.emit("chat:message", {
    type: "chat_message",
    matchId: Number(matchId),
    message: chatMessage,
  });

  return chatMessage;
};

export const getChatMessages = async ({
  matchId,
  limit = 50,
}) => {
  const matchResult = await pool.query(
    `SELECT id FROM matches WHERE id = $1`,
    [matchId]
  );

  if (matchResult.rowCount === 0) {
    const error = new Error("Match not found");
    error.statusCode = 404;
    throw error;
  }

  const result = await pool.query(
    `SELECT
       cm.id,
       cm.user_id,
       cm.match_id,
       cm.message,
       cm.created_at,
       u.username
     FROM chat_messages cm
     JOIN users u ON u.id = cm.user_id
     WHERE cm.match_id = $1
       AND cm.moderation_status = 'approved'
     ORDER BY cm.id DESC
     LIMIT $2`,
    [matchId, limit]
  );

  // Return messages in chronological order for the chat UI.
  return result.rows.reverse();
};
