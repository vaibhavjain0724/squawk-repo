const { test, before, after, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const { Project, Issue, Event } = require("../models");
const { setRedisClientForTests } = require("../redis");
const {
  STREAM_KEY,
  GROUP_NAME,
  enqueueEvent,
  ensureConsumerGroup,
  consumeBatch
} = require("../services/eventStream");

let mongoServer;

function createStreamRedisMock() {
  const entries = [];
  const acked = [];
  let seq = 0;
  let groupCreated = false;

  return {
    isReady: true,
    entries,
    acked,
    async xAdd(key, _id, fields) {
      assert.equal(key, STREAM_KEY);
      seq++;
      const id = `${Date.now()}-${seq}`;
      entries.push({ id, message: fields });
      return id;
    },
    async xGroupCreate(key, group) {
      assert.equal(key, STREAM_KEY);
      assert.equal(group, GROUP_NAME);
      if (groupCreated) {
        throw new Error("BUSYGROUP Consumer Group name already exists");
      }
      groupCreated = true;
      return "OK";
    },
    async xReadGroup(group, _consumer, streams) {
      assert.equal(group, GROUP_NAME);
      assert.equal(streams[0].key, STREAM_KEY);
      if (entries.length === 0) return null;
      const batch = entries.splice(0, entries.length);
      return [{ name: STREAM_KEY, messages: batch }];
    },
    async xAck(key, group, id) {
      assert.equal(key, STREAM_KEY);
      assert.equal(group, GROUP_NAME);
      acked.push(id);
      return 1;
    }
  };
}

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  setRedisClientForTests(null);
  await Promise.all([Project.deleteMany({}), Issue.deleteMany({}), Event.deleteMany({})]);
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

test("Redis Stream enqueue, consumer group creation, batch consume, and XACK", async () => {
  const mock = createStreamRedisMock();
  setRedisClientForTests(mock);

  const project = await Project.create({
    owner: new mongoose.Types.ObjectId(),
    name: "Stream Project",
    apiKeyHash: "hash_stream_1",
    apiKeyPrefix: "sq_stream123"
  });

  await ensureConsumerGroup(mock);
  // Idempotent on BUSYGROUP
  await ensureConsumerGroup(mock);

  const queued = await enqueueEvent({
    projectId: project._id,
    credentialType: "browser",
    event: {
      eventId: "stream-evt-1",
      type: "TypeError",
      message: "Streamed error",
      stack: "TypeError: Streamed error\n at app.js:1:1",
      url: "https://example.com",
      environment: "production",
      release: "1.0.0",
      timestamp: new Date().toISOString()
    }
  });

  assert.equal(queued.queued, true);
  assert.ok(queued.streamId);
  assert.equal(mock.entries.length, 1);

  const processed = await consumeBatch(mock, "worker-test", 0);
  assert.equal(processed, 1);
  assert.deepEqual(mock.acked, [queued.streamId]);

  const savedIssue = await Issue.findOne({ projectId: project._id });
  const savedEvent = await Event.findOne({ eventId: "stream-evt-1" });
  assert.ok(savedIssue);
  assert.equal(savedIssue.count, 1);
  assert.ok(savedEvent);
});

test("enqueueEvent fails open when Redis Stream is unavailable", async () => {
  setRedisClientForTests(null);
  const res = await enqueueEvent({
    projectId: "p1",
    event: { eventId: "e1", type: "Error", message: "fallback" },
    credentialType: "server"
  });
  assert.deepEqual(res, { queued: false });
});
