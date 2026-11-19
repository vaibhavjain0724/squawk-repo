
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters";

const app = require("../app");
const { User, Project } = require("../models");

let mongoServer;
let token;
let user;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({})
  ]);

  user = await User.create({
    email: "project@example.com",
    passwordHash: "test-hash"
  });

  token = jwt.sign(
    { id: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

test("creates a project and returns its ingestion key once", async () => {
  const response = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "My application" });

  assert.equal(response.status, 201);
  assert.ok(response.body.ingestKey.startsWith("sq_"));

  const project = await Project.findById(response.body.project.id)
    .select("+apiKeyHash");

  assert.ok(project);
  assert.notEqual(project.apiKeyHash, response.body.ingestKey);
  assert.equal(project.name, "My application");
});

test("lists only projects owned by the authenticated user", async () => {
  await Project.create({
    owner: user._id,
    name: "My project",
    apiKeyHash: "hash-one",
    apiKeyPrefix: "sq_hash_one"
  });

  const otherUser = await User.create({
    email: "other@example.com",
    passwordHash: "test-hash"
  });

  await Project.create({
    owner: otherUser._id,
    name: "Other project",
    apiKeyHash: "hash-two",
    apiKeyPrefix: "sq_hash_two"
  });

  const response = await request(app)
    .get("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.projects.length, 1);
  assert.equal(response.body.projects[0].name, "My project");
});

test("rotates the ingestion key", async () => {
  const created = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Rotation test" });

  const oldKey = created.body.ingestKey;

  const response = await request(app)
    .post(`/api/v1/projects/${created.body.project.id}/rotate-key`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.notEqual(response.body.ingestKey, oldKey);
});

test("rejects project access from another user", async () => {
  const created = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Private project" });

  const otherUser = await User.create({
    email: "intruder@example.com",
    passwordHash: "test-hash"
  });

  const otherToken = jwt.sign(
    { id: otherUser._id.toString() },
    process.env.JWT_SECRET
  );

  const response = await request(app)
    .get(`/api/v1/projects/${created.body.project.id}`)
    .set("Authorization", `Bearer ${otherToken}`);

  assert.equal(response.status, 404);
});
