
import { WebSocketServer, WebSocket } from "ws";
import { pool } from "../config/database.js";
import { eventBus } from "./eventBus.js";

export const attachWebSocketServer = (httpServer) => {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });

  // Handle incoming WebSocket connections.
  httpServer.on("upgrade", async (request, socket, head) => {
    let matchId;

    try {
      const url = new URL(
        request.url,
        "http://localhost"
      );

      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }

      matchId = url.searchParams.get("matchId");

      if (!matchId || !/^[1-9]\d*$/.test(matchId)) {
        socket.destroy();
        return;
      }

      // Only accept connections for existing matches.
      const result = await pool.query(
        "SELECT id FROM matches WHERE id = $1",
        [matchId]
      );

      if (result.rows.length === 0) {
        socket.destroy();
        return;
      }

      wss.handleUpgrade(
        request,
        socket,
        head,
        (webSocket) => {
          wss.emit("connection", webSocket, request, matchId);
        }
      );

    } catch (error) {
      console.error("WebSocket upgrade error:", error);
      socket.destroy();
    }
  });

  // Subscribe a viewer to one match.
  wss.on("connection", (ws, request, matchId) => {
    ws.matchId = String(matchId);

    console.log(
      `WebSocket connected: match ${matchId}`
    );

    ws.send(JSON.stringify({
      type: "connected",
      matchId: Number(matchId),
    }));

    ws.on("message", (message) => {
      // This server currently supports read-only clients.
      // Clients cannot submit scoring events through WebSocket.
      console.log(
        `Ignored unsupported client message for match ${matchId}`
      );
    });

    ws.on("close", () => {
      console.log(
        `WebSocket disconnected: match ${matchId}`
      );
    });

    ws.on("error", (error) => {
      console.error("WebSocket client error:", error.message);
    });
  });

  // Broadcast newly committed balls to viewers of that match.
  const broadcastBall = (event) => {
    const message = JSON.stringify({
      type: "ball",
      matchId: event.matchId,
      seq: event.seq,
      ball: event.ball,
      innings: event.innings,
    });

    for (const client of wss.clients) {
      if (
        client.readyState === WebSocket.OPEN &&
        client.matchId === String(event.matchId)
      ) {
        client.send(message, (error) => {
          if (error) {
            console.error(
              "WebSocket send error:",
              error.message
            );
          }
        });
      }
    }
  };

  eventBus.on("ball:recorded", broadcastBall);

  // Clean up the event listener when the server closes.
  httpServer.on("close", () => {
    eventBus.off("ball:recorded", broadcastBall);
  });

  console.log("WebSocket server initialized at /ws");

  return wss;
};
