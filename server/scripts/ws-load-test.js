
import WebSocket from "ws";

const MATCH_ID = process.env.MATCH_ID || "1";
const SINCE = Number(process.env.SINCE ?? 0);

const CLIENTS_PER_INSTANCE = 25;
const PORTS = [5000, 5001];
const WAIT_TIME = 20000;

if (!Number.isSafeInteger(SINCE) || SINCE < 0) {
  throw new Error("SINCE must be a non-negative safe integer");
}

const clients = [];
const receivedEvents = new Map();

let connected = 0;
let failed = 0;

const connectClient = (port, index) => {
  return new Promise((resolve) => {
    const url =
      `ws://localhost:${port}/ws` +
      `?matchId=${MATCH_ID}&since=${SINCE}`;

    const ws = new WebSocket(url);

    const timeout = setTimeout(() => {
      if (ws.readyState !== WebSocket.OPEN) {
        failed++;
        ws.terminate();
        resolve();
      }
    }, 10000);

    ws.on("open", () => {
      clearTimeout(timeout);
      connected++;
      resolve();
    });

    ws.on("message", (raw) => {
      try {
        const event = JSON.parse(raw.toString());

        if (
          event.type !== "ball" ||
          event.replay === true
        ) {
          return;
        }

        const seq = Number(event.seq);

        if (!receivedEvents.has(seq)) {
          receivedEvents.set(seq, {
            clients: new Set(),
            firstAt: Date.now(),
            lastAt: Date.now(),
          });
        }

        const record = receivedEvents.get(seq);

        record.clients.add(`${port}-${index}`);
        record.lastAt = Date.now();

      } catch (error) {
        console.error("Invalid WebSocket message:", error.message);
      }
    });

    ws.on("error", (error) => {
      failed++;
      console.error(
        `Client ${port}-${index}:`,
        error.message
      );
    });

    clients.push(ws);
  });
};

const run = async () => {
  console.log("Connecting 50 WebSocket clients...");

  for (const port of PORTS) {
    const tasks = [];

    for (let i = 0; i < CLIENTS_PER_INSTANCE; i++) {
      tasks.push(connectClient(port, i));
    }

    await Promise.all(tasks);
  }

  console.log(`Connected clients: ${connected}/50`);
  console.log(`Failed connections: ${failed}`);

  if (connected !== 50) {
    console.error("Connection test failed.");
  } else {
    console.log("\nAll clients connected.");
    console.log("Now record ONE new ball using Instance A.");
    console.log("Use your existing scoring API in Postman.");
  }

  await new Promise((resolve) => {
    setTimeout(resolve, WAIT_TIME);
  });

  console.log("\nLIVE BROADCAST RESULTS");

  if (receivedEvents.size === 0) {
    console.log("No new live ball event received.");
  }

  for (const [seq, result] of receivedEvents) {
    const count = result.clients.size;
    const spread = result.lastAt - result.firstAt;

    console.log(`\nBall sequence: ${seq}`);
    console.log(`Clients received: ${count}/50`);
    console.log(`Delivery spread: ${spread} ms`);
    console.log(
      `Result: ${
        count === 50 && spread <= 1000
          ? "PASS"
          : "CHECK"
      }`
    );
  }

  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.close();
    }
  }
};

run().catch((error) => {
  console.error("Load test failed:", error);
  process.exitCode = 1;
});
