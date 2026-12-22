
import { WebSocketServer, WebSocket } from "ws";
import { pool } from "../config/database.js";
import { eventBus } from "./eventBus.js";
import { getMissedBalls } from "../services/replay.service.js";

const sendJson = (ws, data) => {
  if (ws.readyState !== WebSocket.OPEN) {
    return false;
  }

  ws.send(JSON.stringify(data));
  return true;
};

export const attachWebSocketServer = (httpServer) => {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });

  const handleChatMessage = (chatEvent) => {
  for (const client of wss.clients) {
    if (
      client.readyState === WebSocket.OPEN &&
      client.matchId === chatEvent.matchId
    ) {
      client.send(JSON.stringify(chatEvent));
    }
  }
};

eventBus.on("chat:message", handleChatMessage);

  // Handle incoming connections.
  httpServer.on("upgrade", async (request, socket, head) => {
    try {
      const url = new URL(
        request.url,
        "http://localhost"
      );

      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }

      const matchId = url.searchParams.get("matchId");
      const sinceParam = url.searchParams.get("since") ?? "0";

      if (
        !matchId ||
        !/^[1-9]\d*$/.test(matchId) ||
        !/^\d+$/.test(sinceParam)
      ) {
        socket.destroy();
        return;
      }

      const since = Number(sinceParam);

      if (!Number.isSafeInteger(since)) {
        socket.destroy();
        return;
      }

      // Verify that the match exists.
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
        (ws) => {
          wss.emit(
            "connection",
            ws,
            request,
            matchId,
            since
          );
        }
      );

    } catch (error) {
      console.error("WebSocket upgrade error:", error);
      socket.destroy();
    }
  });

  // Establish a viewer connection and replay missed events.
  wss.on(
    "connection",
    async (ws, request, matchId, since) => {
      ws.matchId = String(matchId);
      ws.lastSentSeq = since;

      // Live events arriving during replay are buffered.
      ws.replaying = true;
      ws.pendingEvents = [];

      console.log(
        `Viewer connected to match ${matchId}, since ${since}`
      );

      sendJson(ws, {
        type: "connected",
        matchId: Number(matchId),
        since,
      });

      try {
        // Retrieve all missed balls.
        const missedBalls = await getMissedBalls(
          matchId,
          since
        );

        if (ws.readyState !== WebSocket.OPEN) {
          return;
        }

        // Replay historical events in sequence.
        for (const event of missedBalls) {
          if (ws.readyState !== WebSocket.OPEN) {
            return;
          }

          if (event.seq <= ws.lastSentSeq) {
            continue;
          }

          sendJson(ws, event);
          ws.lastSentSeq = event.seq;
        }

        // Sort events that arrived during replay.
        ws.pendingEvents.sort(
          (a, b) => a.seq - b.seq
        );

        // Deliver buffered events without duplicates.
        for (const event of ws.pendingEvents) {
          if (ws.readyState !== WebSocket.OPEN) {
            return;
          }

          if (event.seq <= ws.lastSentSeq) {
            continue;
          }

          sendJson(ws, {
            type: "ball",
            matchId: event.matchId,
            seq: event.seq,
            ball: event.ball,
            innings: event.innings,
            replay: false,
          });

          ws.lastSentSeq = event.seq;
        }

        ws.pendingEvents = [];
        ws.replaying = false;

        sendJson(ws, {
          type: "replay_complete",
          matchId: Number(matchId),
          lastSeq: ws.lastSentSeq,
        });

      } catch (error) {
        console.error("Replay error:", error);

        sendJson(ws, {
          type: "error",
          message: "Unable to replay missed deliveries",
        });

        ws.close(1011, "Replay failed");
        return;
      }

      ws.on("message", () => {
        // Scoring is not allowed through viewer WebSockets.
      });

      ws.on("close", () => {
        ws.pendingEvents = [];

        console.log(
          `Viewer disconnected from match ${matchId}`
        );
      });

      ws.on("error", (error) => {
        console.error("WebSocket error:", error.message);
      });
    }
  );

  // Broadcast newly committed deliveries.
  const broadcastBall = (event) => {
    for (const client of wss.clients) {
      if (
        client.readyState !== WebSocket.OPEN ||
        client.matchId !== String(event.matchId)
      ) {
        continue;
      }

      // Buffer while historical events are replayed.
      if (client.replaying) {
        client.pendingEvents.push(event);
        continue;
      }

      // Ignore events already delivered.
      if (event.seq <= client.lastSentSeq) {
        continue;
      }

      sendJson(client, {
        type: "ball",
        matchId: event.matchId,
        seq: event.seq,
        ball: event.ball,
        innings: event.innings,
        replay: false,
      });

      client.lastSentSeq = event.seq;
    }
  };

  eventBus.on("ball:recorded", broadcastBall);

  httpServer.on("close", () => {
  eventBus.off("ball:recorded", handleBallRecorded);
  eventBus.off("chat:message", handleChatMessage);
  eventBus.off("commentary:generated", handleCommentary);
});

  console.log("WebSocket server initialized at /ws");

  return wss;
};

const handleCommentary = (commentaryEvent) => {
  for (const client of wss.clients) {
    if (
      client.readyState === WebSocket.OPEN &&
      client.matchId === commentaryEvent.matchId
    ) {
      client.send(JSON.stringify(commentaryEvent));
    }
  }
};

eventBus.on("commentary:generated", handleCommentary);