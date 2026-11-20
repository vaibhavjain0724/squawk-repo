const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters";
process.env.RATE_LIMIT_MAX = "2";
process.env.RATE_LIMIT_WINDOW_MS = "1000";

const app = require("../app");
const { setRedisClientForTests } = require("../redis");
const { User, Project, Issue, Event } = require("../models");
const { generateApiKey, hashApiKey } = require("../services/apiKey");
const { createRedisMock } = require("./redisMock");

let mongoServer;
let project;
let apiKey;
let redis;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Issue.deleteMany({}),
    Event.deleteMany({})
  ]);

  redis = createRedisMock();
  setRedisClientForTests(redis);

  const user = await User.create({
    email: "rate-limit@example.com",
    passwordHash: "test-hash"
  });

  apiKey = generateApiKey();
  project = await Project.create({
    owner: user._id,
    name: "Rate limit test",
    apiKeyHash: hashApiKey(apiKey),
    apiKeyPrefix: apiKey.slice(0, 12)
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

function sampleEvent(eventId) {
  return {
    eventId,
    type: "Error",
    message: `Rate limit test ${eventId}`,
    timestamp: new Date().toISOString()
  };
}

function sendEvent(eventId, key = apiKey) {
  return request(app)
    .post("/api/v1/ingest")
    .set("X-Squawk-Key", key)
    .send(sampleEvent(eventId));
}

test("allows ingestion requests below the project limit", async () => {
  const response = await sendEvent("allowed-1");
  assert.equal(response.status, 202);
});

test("returns 429 and Retry-After after the project limit", async () => {
  await sendEvent("limit-1");
  await sendEvent("limit-2");
  const response = await sendEvent("limit-3");

  assert.equal(response.status, 429);
  assert.equal(response.body.error, "Too many ingestion requests. Try again later.");
  assert.ok(Number(response.headers["retry-after"]) >= 1);
});

test("keeps limits independent for different projects", async () => {
  const secondKey = generateApiKey();
  await Project.create({
    owner: project.owner,
    name: "Second project",
    apiKeyHash: hashApiKey(secondKey),
    apiKeyPrefix: secondKey.slice(0, 12)
  });

  await sendEvent("one-1");
  await sendEvent("one-2");
  assert.equal((await sendEvent("one-3")).status, 429);

  const response = await request(app)
    .post("/api/v1/ingest")
    .set("X-Squawk-Key", secondKey)
    .send(sampleEvent("two-1"));

  assert.equal(response.status, 202);
});

test("rejects invalid ingestion keys before running rate limiting", async () => {
  const response = await sendEvent("invalid-key", "not-a-real-key");

  assert.equal(response.status, 401);
  assert.equal(redis.getEvalCalls(), 0);
});

test("returns 503 when Redis is unavailable", async () => {
  redis.failRequests();
  const response = await sendEvent("redis-down");

  assert.equal(response.status, 503);
  assert.equal(response.body.error, "Rate limiting is temporarily unavailable.");
});

test("allows requests again after the fixed window expires", async () => {
  await sendEvent("window-1");
  await sendEvent("window-2");
  assert.equal((await sendEvent("window-3")).status, 429);

  await new Promise((resolve) => setTimeout(resolve, 1100));
  assert.equal((await sendEvent("window-4")).status, 202);
});
