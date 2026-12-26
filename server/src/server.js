
import "dotenv/config";
import http from "node:http";

import app from "./app.js";
import {
  connectDatabase,
  closeDatabase,
} from "./config/database.js";

import {
  attachWebSocketServer,
} from "./realtime/websocket.js";

import { startCommentaryWorker } from "./workers/commentary.worker.js";
import { stopCommentaryWorker } from "./workers/commentary.worker.js";
import { startRedis, stopRedis } from "./config/redis.js";
import { startSimulator, stopSimulator, ensureDemoMatch } from "./services/simulator.service.js";

const PORT = process.env.PORT || 5000;

const httpServer = http.createServer(app);

attachWebSocketServer(httpServer);

const startServer = async () => {
  try {
    await connectDatabase();

    await startRedis();
    await ensureDemoMatch();

    startCommentaryWorker();
    startSimulator();

    httpServer.listen(PORT, "0.0.0.0", () => {
      console.log(`Krikbuzz API running on port ${PORT}`);
      console.log(`Health: http://localhost:${PORT}/api/health`);
      console.log(`WebSocket: ws://localhost:${PORT}/ws`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down...`);

  stopCommentaryWorker();
  await stopSimulator();

  httpServer.close(async () => {
    await stopRedis();
    await closeDatabase();
    process.exit(0);
  });

  setTimeout(() => {
    console.error("Forced shutdown");
    process.exit(1);
  }, 10000).unref();
};
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
