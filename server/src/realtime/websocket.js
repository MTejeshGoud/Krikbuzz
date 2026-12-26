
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

  // --------------------------------------------------
  // 1. BROADCAST BALL EVENTS
  // --------------------------------------------------

  const broadcastBall = (payload) => {
    for (const client of wss.clients) {
      if (
        client.readyState !== WebSocket.OPEN ||
        Number(client.matchId) !== Number(payload.matchId)
      ) {
        continue;
      }

      const seq = Number(payload.seq);

      // Ignore duplicate or older deliveries.
      if (seq <= Number(client.lastSentSeq ?? 0)) {
        continue;
      }

      // Buffer live events while historical replay is running.
      if (client.replaying) {
        client.pendingEvents.push(payload);
        continue;
      }

      sendJson(client, {
        type: "ball",
        matchId: Number(payload.matchId),
        seq,
        ball: payload.ball,
        innings: payload.innings,
        replay: false,
      });

      client.lastSentSeq = seq;
    }
  };

  // --------------------------------------------------
  // 2. BROADCAST CHAT EVENTS
  // --------------------------------------------------

  const broadcastChat = (chatEvent) => {
    for (const client of wss.clients) {
      if (
        client.readyState === WebSocket.OPEN &&
        Number(client.matchId) === Number(chatEvent.matchId)
      ) {
        sendJson(client, {
          type: "chat",
          matchId: Number(chatEvent.matchId),
          message: chatEvent,
        });
      }
    }
  };

  // --------------------------------------------------
  // 3. BROADCAST COMMENTARY EVENTS
  // --------------------------------------------------

  const broadcastCommentary = (commentaryEvent) => {
    for (const client of wss.clients) {
      if (
        client.readyState === WebSocket.OPEN &&
        Number(client.matchId) === Number(commentaryEvent.matchId)
      ) {
        sendJson(client, {
          type: "commentary",
          matchId: Number(commentaryEvent.matchId),
          commentary: commentaryEvent,
        });
      }
    }
  };

  // --------------------------------------------------
  // 4. REGISTER LOCAL AND REMOTE EVENT LISTENERS
  // --------------------------------------------------

  eventBus.on("ball:recorded", broadcastBall);
  eventBus.on("cluster:ball:recorded", broadcastBall);

  eventBus.on("chat:message", broadcastChat);
  eventBus.on("cluster:chat:message", broadcastChat);

  eventBus.on("commentary:generated", broadcastCommentary);
  eventBus.on(
    "cluster:commentary:generated",
    broadcastCommentary
  );

  // --------------------------------------------------
  // 5. HANDLE HTTP UPGRADE REQUESTS
  // --------------------------------------------------

  const handleUpgrade = async (request, socket, head) => {
    try {
      const url = new URL(request.url, "http://localhost");

      if (url.pathname !== "/ws") {
        socket.destroy();
        return;
      }

      const matchId = url.searchParams.get("matchId");
      const sinceParam = url.searchParams.get("since") ?? "0";

      if (
        !matchId ||
        (matchId !== "demo" && !/^[1-9]\d*$/.test(matchId)) ||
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

      // Confirm that the requested match exists.
      const result = matchId === "demo"
        ? await pool.query("SELECT id FROM matches WHERE external_id = 'demo' LIMIT 1")
        : await pool.query("SELECT id FROM matches WHERE id = $1", [matchId]);

      if (result.rowCount === 0) {
        socket.destroy();
        return;
      }
      const resolvedMatchId = String(result.rows[0].id);

      wss.handleUpgrade(
        request,
        socket,
        head,
        (ws) => {
          wss.emit(
            "connection",
            ws,
            request,
            resolvedMatchId,
            since
          );
        }
      );
    } catch (error) {
      console.error("WebSocket upgrade error:", error.message);
      socket.destroy();
    }
  };

  httpServer.on("upgrade", handleUpgrade);

  // --------------------------------------------------
  // 6. ESTABLISH CONNECTION AND REPLAY MISSED BALLS
  // --------------------------------------------------

  const handleConnection = async (ws, request, matchId, since) => {
    ws.matchId = String(matchId);
    ws.lastSentSeq = since;
    ws.replaying = true;
    ws.pendingEvents = [];

    console.log(
      `Viewer connected to match ${matchId}, since ${since}`
    );

    // Attach handlers immediately, including during replay.
    ws.on("message", () => {
      // Viewer WebSockets cannot submit scoring events.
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

    sendJson(ws, {
      type: "connected",
      matchId: Number(matchId),
      since,
    });

    try {
      // Retrieve historical deliveries from PostgreSQL.
      const missedBalls = await getMissedBalls(
        matchId,
        since
      );

      if (ws.readyState !== WebSocket.OPEN) {
        return;
      }

      // Send historical events in sequence order.
      for (const event of missedBalls) {
        if (ws.readyState !== WebSocket.OPEN) {
          return;
        }

        const seq = Number(event.seq);

        if (seq <= ws.lastSentSeq) {
          continue;
        }

        sendJson(ws, {
          ...event,
          replay: true,
        });

        ws.lastSentSeq = seq;
      }

      // Deliver live events that arrived during replay.
      ws.pendingEvents.sort(
        (a, b) => Number(a.seq) - Number(b.seq)
      );

      for (const event of ws.pendingEvents) {
        if (ws.readyState !== WebSocket.OPEN) {
          return;
        }

        const seq = Number(event.seq);

        if (seq <= ws.lastSentSeq) {
          continue;
        }

        sendJson(ws, {
          type: "ball",
          matchId: Number(event.matchId),
          seq,
          ball: event.ball,
          innings: event.innings,
          replay: false,
        });

        ws.lastSentSeq = seq;
      }

      ws.pendingEvents = [];
      ws.replaying = false;

      sendJson(ws, {
        type: "replay_complete",
        matchId: Number(matchId),
        lastSeq: ws.lastSentSeq,
      });

    } catch (error) {
      console.error("Replay error:", error.message);

      sendJson(ws, {
        type: "error",
        message: "Unable to replay missed deliveries",
      });

      ws.close(1011, "Replay failed");
    }
  };

  wss.on("connection", handleConnection);

  // --------------------------------------------------
  // 7. CLEANUP
  // --------------------------------------------------

  const cleanup = () => {
    httpServer.off("upgrade", handleUpgrade);

    wss.off("connection", handleConnection);

    eventBus.off("ball:recorded", broadcastBall);
    eventBus.off("cluster:ball:recorded", broadcastBall);

    eventBus.off("chat:message", broadcastChat);
    eventBus.off("cluster:chat:message", broadcastChat);

    eventBus.off("commentary:generated", broadcastCommentary);
    eventBus.off(
      "cluster:commentary:generated",
      broadcastCommentary
    );

    for (const client of wss.clients) {
      client.close(1001, "Server shutting down");
    }

    console.log("WebSocket event listeners cleaned up");
  };

  httpServer.once("close", cleanup);

  console.log("WebSocket server initialized at /ws");

  return wss;
};
