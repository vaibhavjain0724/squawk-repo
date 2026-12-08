require("dotenv").config();

const cluster = require("node:cluster");
const os = require("node:os");
const mongoose = require("mongoose");
const app = require("./app");
const { closeRedis, connectRedis } = require("./redis");
const { closeTimescale, connectTimescale } = require("./timescale");
const {
  startStreamConsumer,
  stopStreamConsumer
} = require("./services/eventStream");

function resolveWorkerCount() {
  const raw = process.env.CLUSTER_WORKERS ?? process.env.WEB_CONCURRENCY;

  if (raw !== undefined && raw !== "") {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isInteger(parsed) && parsed > 0) {
      return parsed;
    }
  }

  const cpus =
    typeof os.availableParallelism === "function"
      ? os.availableParallelism()
      : os.cpus().length;

  // Keep worker count conservative (max 2 by default) for 512 MB memory tiers.
  return Math.min(2, Math.max(1, cpus));
}

const startServer = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured");
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }

  if (!process.env.REDIS_URL) {
    throw new Error("REDIS_URL is not configured");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`[worker ${process.pid}] MongoDB connected successfully`);

  await connectRedis();
  console.log(`[worker ${process.pid}] Redis connected successfully`);

  try {
    const started = await startStreamConsumer(`worker-${process.pid}`);
    if (started) {
      console.log(`[worker ${process.pid}] Redis Stream consumer group active`);
    }
  } catch (error) {
    console.warn(`[worker ${process.pid}] Redis Stream consumer unavailable: ${error.message}`);
  }

  if (process.env.TIMESCALE_URL) {
    try {
      await connectTimescale();
      console.log(`[worker ${process.pid}] TimescaleDB connected successfully`);
    } catch (error) {
      console.warn(`[worker ${process.pid}] TimescaleDB unavailable: ${error.message}`);
    }
  }

  const PORT = process.env.PORT || 5000;

  const server = app.listen(PORT, () => {
    console.log(`[worker ${process.pid}] Squawk API running on port ${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`[worker ${process.pid}] ${signal} received. Shutting down...`);

    await stopStreamConsumer();
    server.close(async () => {
      await closeTimescale();
      await closeRedis();
      await mongoose.connection.close();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

function startCluster() {
  const workerCount = resolveWorkerCount();

  if (workerCount <= 1) {
    return startServer();
  }

  if (cluster.isPrimary) {
    let shuttingDown = false;
    console.log(
      `[primary ${process.pid}] Starting ${workerCount} Express API workers`
    );

    for (let i = 0; i < workerCount; i++) {
      cluster.fork();
    }

    cluster.on("exit", (worker, code, signal) => {
      if (shuttingDown) return;
      console.warn(
        `[primary ${process.pid}] Worker ${worker.process.pid} exited (${signal || code}). Respawning...`
      );
      cluster.fork();
    });

    const shutdownPrimary = (signal) => {
      shuttingDown = true;
      console.log(`[primary ${process.pid}] ${signal} received. Stopping workers...`);
      for (const worker of Object.values(cluster.workers)) {
        worker?.kill(signal);
      }
    };

    process.on("SIGTERM", () => shutdownPrimary("SIGTERM"));
    process.on("SIGINT", () => shutdownPrimary("SIGINT"));
    return Promise.resolve();
  }

  return startServer();
}

if (require.main === module) {
  startCluster().catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  });
}

module.exports = { startServer, startCluster, resolveWorkerCount };
