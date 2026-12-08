const { test, before, after, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const jwt = require("jsonwebtoken");

const app = require("../app");
const { User, Project } = require("../models");
const { setTimescalePoolForTests } = require("../timescale");
const { setRedisClientForTests } = require("../redis");
const { recordErrorMetric, getProjectAnalytics } = require("../services/analytics");

let mongoServer;

before(async () => {
  process.env.JWT_SECRET = "test-jwt-secret-at-least-32-characters-long";
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  setTimescalePoolForTests(null);
  setRedisClientForTests(null);
  delete process.env.DEVELOPER_ACCESS_CODE;
  await Promise.all([User.deleteMany({}), Project.deleteMany({})]);
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

test("recordErrorMetric and getProjectAnalytics query TimescaleDB pool", async () => {
  const inserted = [];
  const fakePool = {
    async query(sql, params) {
      if (sql.startsWith("INSERT INTO error_events")) {
        inserted.push(params);
        return { rows: [] };
      }
      if (sql.includes("time_bucket")) {
        return {
          rows: [
            {
              bucket: "2026-12-09T00:00:00.000Z",
              total: 3,
              server_count: 1,
              browser_count: 2
            }
          ]
        };
      }
      if (sql.includes("GROUP BY type")) {
        return { rows: [{ label: "TypeError", count: 2 }, { label: "Error", count: 1 }] };
      }
      if (sql.includes("GROUP BY environment")) {
        return { rows: [{ label: "production", count: 3 }] };
      }
      if (sql.includes("GROUP BY credential_type")) {
        return { rows: [{ label: "browser", count: 2 }, { label: "server", count: 1 }] };
      }
      if (sql.includes("COUNT(DISTINCT issue_id)")) {
        return {
          rows: [{ total_events: 3, unique_issues: 2, server_events: 1, browser_events: 2 }]
        };
      }
      return { rows: [] };
    }
  };

  setTimescalePoolForTests(fakePool);

  const ok = await recordErrorMetric({
    projectId: "proj_1",
    issueId: "issue_1",
    event: {
      eventId: "evt_1",
      type: "TypeError",
      environment: "production",
      timestamp: "2026-12-09T00:05:00.000Z"
    },
    credentialType: "browser"
  });
  assert.equal(ok, true);
  assert.equal(inserted.length, 1);

  const analytics = await getProjectAnalytics("proj_1", "24h");
  assert.equal(analytics.available, true);
  assert.equal(analytics.summary.totalEvents, 3);
  assert.equal(analytics.summary.browserEvents, 2);
  assert.equal(analytics.timeseries.length, 1);
  assert.equal(analytics.byType[0].label, "TypeError");
});

test("developer overview blocks non-admin users and enforces DEVELOPER_ACCESS_CODE", async () => {
  const regularUser = await User.create({
    email: "user@example.com",
    passwordHash: "hashed",
    role: "user"
  });
  const adminUser = await User.create({
    email: "admin@example.com",
    passwordHash: "hashed",
    role: "admin"
  });
  await Project.create({
    owner: regularUser._id,
    name: "Customer App",
    apiKeyHash: "hash_1",
    apiKeyPrefix: "sq_test1234",
    browserKeyHash: "bhash_1",
    browserKeyPrefix: "sq_pub_test123"
  });

  const userToken = jwt.sign({ id: regularUser._id.toString() }, process.env.JWT_SECRET);
  const adminToken = jwt.sign({ id: adminUser._id.toString() }, process.env.JWT_SECRET);

  // Regular user -> 403
  const forbiddenRes = await request(app)
    .get("/api/v1/admin/overview")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(forbiddenRes.status, 403);
  assert.equal(forbiddenRes.body.code, "ADMIN_REQUIRED");

  // Admin without access code when DEVELOPER_ACCESS_CODE is set -> 403
  process.env.DEVELOPER_ACCESS_CODE = "super-secret-dev-code";
  const missingCodeRes = await request(app)
    .get("/api/v1/admin/overview")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(missingCodeRes.status, 403);
  assert.equal(missingCodeRes.body.code, "DEVELOPER_KEY_REQUIRED");

  // Admin with valid access code -> 200
  const okRes = await request(app)
    .get("/api/v1/admin/overview")
    .set("Authorization", `Bearer ${adminToken}`)
    .set("X-Developer-Key", "super-secret-dev-code");
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.stats.totalUsers, 2);
  assert.equal(okRes.body.stats.totalProjects, 1);
  assert.equal(okRes.body.keys[0].serverKeyPrefix, "sq_test1234");
  assert.equal(okRes.body.keys[0].browserKeyPrefix, "sq_pub_test123");
});
