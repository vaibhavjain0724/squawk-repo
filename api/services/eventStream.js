const { getRedisClient } = require("../redis");
const { ingestEvent } = require("./ingestionService");
const { recordErrorMetric } = require("./analytics");
const { invalidateProjectCache } = require("./cache");

const STREAM_KEY = "squawk:ingest:stream";
const GROUP_NAME = "squawk-ingest-workers";
const MAX_STREAM_LEN = 10000;

let consumerRunning = false;
let consumerPromise = null;

function getStreamClient() {
  try {
    const client = getRedisClient();
    if (typeof client?.xAdd !== "function") {
      return null;
    }
    return client;
  } catch {
    return null;
  }
}

/**
 * Push a validated, scrubbed event onto the durable Redis Stream.
 * Returns { queued: true, streamId } if buffered, or { queued: false } to fall back.
 */
async function enqueueEvent({ projectId, event, credentialType }) {
  const client = getStreamClient();
  if (!client) {
    return { queued: false };
  }

  try {
    const streamId = await client.xAdd(
      STREAM_KEY,
      "*",
      {
        payload: JSON.stringify({
          projectId: String(projectId),
          event,
          credentialType: credentialType || "server"
        })
      },
      {
        TRIM: {
          strategy: "MAXLEN",
          strategyModifier: "~",
          threshold: MAX_STREAM_LEN
        }
      }
    );

    return { queued: true, streamId };
  } catch (error) {
    console.warn("Redis Stream enqueue failed, falling back to sync:", error.message);
    return { queued: false };
  }
}

/**
 * Ensure the consumer group exists on the ingestion stream.
 */
async function ensureConsumerGroup(client) {
  try {
    await client.xGroupCreate(STREAM_KEY, GROUP_NAME, "$", { MKSTREAM: true });
  } catch (error) {
    if (!/BUSYGROUP/i.test(error.message)) {
      throw error;
    }
  }
}

/**
 * Process a single stream message: persist to MongoDB, record to TimescaleDB, invalidate cache.
 */
async function processStreamEntry(rawPayload) {
  const { projectId, event, credentialType } = JSON.parse(rawPayload);
  const result = await ingestEvent(projectId, event);

  if (!result.duplicate) {
    await recordErrorMetric({
      projectId,
      issueId: result.issueId,
      event,
      credentialType
    });
  }

  await invalidateProjectCache(projectId);
  return result;
}

/**
 * Read and acknowledge one batch of messages for a given consumer.
 */
async function consumeBatch(client, consumerName, blockMs = 2000) {
  const streams = await client.xReadGroup(
    GROUP_NAME,
    consumerName,
    [{ key: STREAM_KEY, id: ">" }],
    { COUNT: 10, BLOCK: blockMs }
  );

  if (!streams || !streams.length) {
    return 0;
  }

  let processed = 0;

  for (const stream of streams) {
    for (const entry of stream.messages) {
      const payload = entry.message?.payload;
      try {
        if (payload) {
          await processStreamEntry(payload);
        }
        await client.xAck(STREAM_KEY, GROUP_NAME, entry.id);
        processed++;
      } catch (error) {
        console.error(
          `[consumer ${consumerName}] Failed processing stream entry ${entry.id}:`,
          error.message
        );
      }
    }
  }

  return processed;
}

/**
 * Start the background Redis Stream consumer loop for this Express worker.
 */
async function startStreamConsumer(consumerName = `worker-${process.pid}`) {
  const client = getStreamClient();
  if (!client || typeof client.xReadGroup !== "function") {
    return false;
  }

  if (consumerRunning) {
    return true;
  }

  await ensureConsumerGroup(client);
  consumerRunning = true;

  consumerPromise = (async () => {
    while (consumerRunning) {
      try {
        await consumeBatch(client, consumerName, 2000);
      } catch (error) {
        if (!consumerRunning) break;
        console.error(`[consumer ${consumerName}] Stream read error:`, error.message);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  })();

  return true;
}

/**
 * Stop the stream consumer loop gracefully.
 */
async function stopStreamConsumer() {
  consumerRunning = false;
  if (consumerPromise) {
    await consumerPromise;
    consumerPromise = null;
  }
}

module.exports = {
  STREAM_KEY,
  GROUP_NAME,
  enqueueEvent,
  ensureConsumerGroup,
  processStreamEntry,
  consumeBatch,
  startStreamConsumer,
  stopStreamConsumer
};
