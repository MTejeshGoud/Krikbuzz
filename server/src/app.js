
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

const app = express();

app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
}));

app.use(express.json({ limit: "100kb" }));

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

app.use("/api", (req, res) => {
  res.status(404).json({
    error: "API endpoint not found",
  });
});

export default app;
