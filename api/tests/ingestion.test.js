
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters";

const app = require("../app");
const { User, Project, Issue, Event } = require("../models");
const { generateApiKey, hashApiKey } = require("../services/apiKey");
const { setRedisClientForTests } = require("../redis");
const { createRedisMock } = require("./redisMock");

let mongoServer;
let project;
let apiKey;

before(async () => {
  setRedisClientForTests(createRedisMock());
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

  const user = await User.create({
    email: "ingest@example.com",
    passwordHash: "test-hash"
  });

  apiKey = generateApiKey();

  project = await Project.create({
    owner: user._id,
    name: "Ingestion test",
    apiKeyHash: hashApiKey(apiKey),
    apiKeyPrefix: apiKey.slice(0, 12)
  });
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

function sampleEvent(overrides = {}) {
  return {
    eventId: "event-123",
    type: "TypeError",
    message: "Cannot read property of undefined",
    stack: "TypeError: Cannot read property of undefined\n at checkout (/app.js:10:5)",
    url: "/checkout",
    environment: "test",
    release: "1.0.0",
    timestamp: new Date().toISOString(),
    ...overrides
  };
}

function sendEvent(event, key = apiKey) {
  return request(app)
    .post("/api/v1/ingest")
    .set("X-Squawk-Key", key)
    .send(event);
}

test("ingests and persists an event", async () => {
  const response = await sendEvent(sampleEvent());

  assert.equal(response.status, 202);
  assert.equal(response.body.duplicate, false);

  const events = await Event.find({ projectId: project._id });
  const issues = await Issue.find({ projectId: project._id });

  assert.equal(events.length, 1);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].count, 1);
});

test("groups repeated errors into the same issue", async () => {
  await sendEvent(sampleEvent({ eventId: "event-1" }));
  await sendEvent(sampleEvent({ eventId: "event-2" }));

  const issues = await Issue.find({ projectId: project._id });
  const events = await Event.find({ projectId: project._id });

  assert.equal(issues.length, 1);
  assert.equal(events.length, 2);
  assert.equal(issues[0].count, 2);
});

test("does not double-count duplicate event delivery", async () => {
  await sendEvent(sampleEvent());
  const response = await sendEvent(sampleEvent());

  assert.equal(response.status, 202);
  assert.equal(response.body.duplicate, true);

  const issue = await Issue.findOne({ projectId: project._id });

  assert.equal(issue.count, 1);
  assert.equal(await Event.countDocuments({ projectId: project._id }), 1);
});

test("rejects an invalid ingestion key", async () => {
  const response = await sendEvent(sampleEvent(), "invalid-key");

  assert.equal(response.status, 401);
});

test("rejects an invalid event payload", async () => {
  const response = await sendEvent({
    eventId: "event-invalid",
    type: "TypeError"
  });

  assert.equal(response.status, 400);
});

test("scrubs sensitive values before persistence", async () => {
  await sendEvent(sampleEvent({
    eventId: "event-secret",
    message: "Request failed with password=hunter2",
    context: {
      accessToken: "secret-token",
      page: "/checkout"
    }
  }));

  const event = await Event.findOne({
    projectId: project._id
  });

  assert.match(event.message, /REDACTED/);
  assert.equal(event.context.accessToken, "[REDACTED]");
});
