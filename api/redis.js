const { createClient } = require("redis");

let redisClient;

function createRedisConnection() {
  if (!process.env.REDIS_URL) {
    throw new Error("REDIS_URL is not configured");
  }

  const client = createClient({ url: process.env.REDIS_URL });

  // Do not log the error object because it can contain connection details.
  client.on("error", () => {
    console.error("Redis connection error");
  });

  return client;
}

async function connectRedis() {
  if (!redisClient) redisClient = createRedisConnection();
  if (!redisClient.isOpen) await redisClient.connect();
  return redisClient;
}

function getRedisClient() {
  if (!redisClient || !redisClient.isReady) {
    throw new Error("Redis is unavailable");
  }

  return redisClient;
}

async function closeRedis() {
  if (redisClient?.isOpen) await redisClient.quit();
}

function setRedisClientForTests(client) {
  redisClient = client;
}

module.exports = { connectRedis, getRedisClient, closeRedis, setRedisClientForTests };
