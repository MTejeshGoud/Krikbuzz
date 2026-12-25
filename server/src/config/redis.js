
import "dotenv/config";
import { createClient } from "redis";
import { randomUUID } from "node:crypto";
import { eventBus } from "../realtime/eventBus.js";

const publisherHandlers = new Map();
const REDIS_URL = process.env.REDIS_URL;

if (!REDIS_URL) {
  throw new Error("REDIS_URL is missing from the server .env file");
}

const CHANNEL = "krikbuzz:events";

export const instanceId = randomUUID();

const publisher = createClient({
  url: REDIS_URL,
});

const subscriber = createClient({
  url: REDIS_URL,
});

publisher.on("error", (error) => {
  console.error("Redis publisher error:", error.message);
});

subscriber.on("error", (error) => {
  console.error("Redis subscriber error:", error.message);
});

const EVENT_TYPES = [
  "ball:recorded",
  "chat:message",
  "commentary:generated",
];

let started = false;

const publishEvent = async (type, payload) => {
  if (!publisher.isReady) {
    console.error(`Redis unavailable; dropped ${type} event`);
    return;
  }

  try {
    await publisher.publish(
      CHANNEL,
      JSON.stringify({
        eventId: randomUUID(),
        origin: instanceId,
        type,
        payload,
        publishedAt: new Date().toISOString(),
      })
    );
  } catch (error) {
    console.error(`Failed to publish ${type}:`, error.message);
  }
};

export const startRedis = async () => {
  if (started) return;

  await publisher.connect();
  await subscriber.connect();

  for (const type of EVENT_TYPES) {
  const handler = (payload) => {
    void publishEvent(type, payload);
  };

  publisherHandlers.set(type, handler);
  eventBus.on(type, handler);
}

  await subscriber.subscribe(CHANNEL, (message) => {
    try {
      const event = JSON.parse(message);

      if (
        !event ||
        event.origin === instanceId ||
        !EVENT_TYPES.includes(event.type) ||
        !event.payload
      ) {
        return;
      }

      // Remote events use a separate namespace.
      // This prevents local workers from processing them again.
      eventBus.emit(`cluster:${event.type}`, event.payload);
    } catch (error) {
      console.error("Invalid Redis event:", error.message);
    }
  });

  started = true;

  console.log("Redis Pub/Sub connected");
  console.log("Redis instance ID:", instanceId);
};

export const stopRedis = async () => {
  if (!started) return;

  for (const [type, handler] of publisherHandlers) {
  eventBus.off(type, handler);
}

publisherHandlers.clear();

  try {
    await subscriber.unsubscribe(CHANNEL);
    await Promise.all([
      subscriber.quit(),
      publisher.quit(),
    ]);
  } catch (error) {
    console.error("Redis shutdown error:", error.message);
  }

  started = false;
  console.log("Redis Pub/Sub disconnected");
};

// ---------------------------------------------------------------
// Leader lock: lets several instances run, with only one of them
// driving shared background work such as the ball simulator.
// ---------------------------------------------------------------
const LEADER_SCRIPT = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('pexpire', KEYS[1], ARGV[2])
end
if redis.call('set', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2]) then
  return 1
end
return 0
`;

const RELEASE_SCRIPT = `
if redis.call('get', KEYS[1]) == ARGV[1] then
  return redis.call('del', KEYS[1])
end
return 0
`;

// Returns true when this instance holds (or has just taken) the lock.
// Call it on every tick: it both acquires and renews.
export const acquireOrRenewLeadership = async (
  key,
  ttlMs,
  owner = instanceId
) => {
  if (!publisher.isReady) return false;

  try {
    const result = await publisher.eval(LEADER_SCRIPT, {
      keys: [key],
      arguments: [owner, String(ttlMs)],
    });
    return Number(result) === 1;
  } catch (error) {
    console.error("Leader lock error:", error.message);
    return false;
  }
};

export const releaseLeadership = async (key, owner = instanceId) => {
  if (!publisher.isReady) return;

  try {
    await publisher.eval(RELEASE_SCRIPT, {
      keys: [key],
      arguments: [owner],
    });
  } catch (error) {
    console.error("Leader release error:", error.message);
  }
};
