
import { pool } from "../config/database.js";
import { eventBus } from "../realtime/eventBus.js";

export const createChatMessage = async ({
  userId,
  matchId,
  message,
  moderation,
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

  const moderationStatus = moderation.approved
    ? "approved"
    : "rejected";

  const result = await pool.query(
    `INSERT INTO chat_messages (
       user_id,
       match_id,
       message,
       moderation_status,
       moderation_reason,
       moderated_at
     )
     VALUES ($1, $2, $3, $4, $5, NOW())
     RETURNING
       id,
       user_id,
       match_id,
       message,
       moderation_status,
       moderation_reason,
       moderated_at,
       created_at`,
    [
      userId,
      matchId,
      message,
      moderationStatus,
      moderation.reason,
    ]
  );

  const chatMessage = result.rows[0];

  const userResult = await pool.query(
    `SELECT username FROM users WHERE id = $1`,
    [userId]
  );

  chatMessage.username = userResult.rows[0].username;

  // Rejected messages are persisted for moderation auditing,
  // but they must never reach other WebSocket clients.
  if (moderation.approved) {
    eventBus.emit("chat:message", {
      type: "chat_message",
      matchId: Number(matchId),
      message: chatMessage,
    });
  }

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

  return result.rows.reverse();
};
