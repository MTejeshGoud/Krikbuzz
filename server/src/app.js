
import express from "express";
import cors from "cors";
import helmet from "helmet";

import authRoutes from "./routes/auth.routes.js";
import matchRoutes from "./routes/match.routes.js";
import scoringRoutes from "./routes/scoring.routes.js";
import predictionRoutes from "./routes/prediction.routes.js";
import leaderboardRoutes from "./routes/leaderboard.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import commentaryRoutes from "./routes/commentary.routes.js";
import askMatchRoutes from "./routes/ask-match.routes.js";
import simulatorRoutes from "./routes/simulator.routes.js";
import summaryRoutes from "./routes/summary.routes.js";

const app = express();

app.use(helmet());

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json({ limit: "100kb" }));

// The public contract uses the stable literal match id "demo" while the
// relational database keeps its BIGINT primary keys. Resolve the alias before
// all match routers so every REST endpoint accepts /api/matches/demo/....
app.use("/api/matches/demo", async (req, res, next) => {
  try {
    const { pool } = await import("./config/database.js");
    const result = await pool.query("SELECT id FROM matches WHERE external_id = 'demo' LIMIT 1");
    if (!result.rowCount) return res.status(503).json({ error: "Demo match is not ready" });
    req.url = `/${result.rows[0].id}${req.url === "/" ? "" : req.url}`;
    next();
  } catch (error) {
    console.error("Demo match resolution failed:", error.message);
    res.status(503).json({ error: "Demo match is temporarily unavailable" });
  }
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", scoringRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", leaderboardRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", commentaryRoutes);
app.use("/api/matches", askMatchRoutes);
app.use("/api/matches", simulatorRoutes);
app.use("/api/matches", summaryRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({
    error: "API endpoint not found",
  });
});

export default app;
