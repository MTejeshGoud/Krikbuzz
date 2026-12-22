
const WINDOW_MS = 10_000;
const MAX_MESSAGES = 5;

const userMessageTimestamps = new Map();

export const chatRateLimit = (req, res, next) => {
  const userId = String(req.user.id);
  const now = Date.now();

  const recentTimestamps = (
    userMessageTimestamps.get(userId) || []
  ).filter((timestamp) => now - timestamp < WINDOW_MS);

  if (recentTimestamps.length >= MAX_MESSAGES) {
    const retryAfterMs =
      WINDOW_MS - (now - recentTimestamps[0]);

    res.set(
      "Retry-After",
      String(Math.max(1, Math.ceil(retryAfterMs / 1000)))
    );

    return res.status(429).json({
      error: "Chat rate limit exceeded",
      message: "You can send a maximum of 5 messages every 10 seconds",
      retryAfterSeconds: Math.max(
        1,
        Math.ceil(retryAfterMs / 1000)
      ),
    });
  }

  recentTimestamps.push(now);
  userMessageTimestamps.set(userId, recentTimestamps);

  // Periodically remove inactive users to prevent unbounded growth.
  if (userMessageTimestamps.size > 1000) {
    for (const [id, timestamps] of userMessageTimestamps) {
      const active = timestamps.some(
        (timestamp) => now - timestamp < WINDOW_MS
      );

      if (!active) {
        userMessageTimestamps.delete(id);
      }
    }
  }

  next();
};
