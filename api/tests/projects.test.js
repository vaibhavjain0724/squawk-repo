
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters";

const app = require("../app");
const { User, Project } = require("../models");
const { hashApiKey } = require("../services/apiKey");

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

test("lists browser key metadata without exposing its value", async () => {
  const created = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Browser metadata" });

  await request(app)
    .post(`/api/v1/projects/${created.body.project.id}/browser-key`)
    .set("Authorization", `Bearer ${token}`);

  const response = await request(app)
    .get("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);
  assert.ok(response.body.projects[0].browserKeyPrefix.startsWith("sq_pub_"));
  assert.equal("browserKey" in response.body.projects[0], false);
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


test("generates a browser key for a project", async () => {
  // First create a project.
  const created = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Browser test" });

  const projectId = created.body.project.id;

  // Request a browser key for that project.
  const response = await request(app)
    .post(`/api/v1/projects/${projectId}/browser-key`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 201);
  assert.ok(response.body.browserKey.startsWith("sq_pub_"));

  // Retrieve the hash explicitly because select:false hides it.
  const project = await Project.findById(projectId)
    .select("+browserKeyHash");

  assert.ok(project.browserKeyHash);

  // The database must not contain the plaintext key.
  assert.notEqual(
    project.browserKeyHash,
    response.body.browserKey
  );
});

test("does not generate a second browser key without rotation", async () => {
  const created = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Browser test" });

  const projectId = created.body.project.id;

  const url = `/api/v1/projects/${projectId}/browser-key`;

  // First generation should succeed.
  const first = await request(app)
    .post(url)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(first.status, 201);

  // Second generation should be rejected.
  const second = await request(app)
    .post(url)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(second.status, 409);
});

test("rotates a browser key", async () => {
  const created = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Browser test" });

  const projectId = created.body.project.id;

  const initial = await request(app)
    .post(`/api/v1/projects/${projectId}/browser-key`)
    .set("Authorization", `Bearer ${token}`);

  const oldKey = initial.body.browserKey;

  const rotated = await request(app)
    .post(`/api/v1/projects/${projectId}/rotate-browser-key`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(rotated.status, 200);
  assert.ok(rotated.body.browserKey.startsWith("sq_pub_"));

  assert.notEqual(
    rotated.body.browserKey,
    oldKey
  );

  const project = await Project.findById(projectId)
    .select("+browserKeyHash");

  assert.equal(
    project.browserKeyHash,
    hashApiKey(rotated.body.browserKey)
  );
});


test("revokes a browser key", async () => {
  const created = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Browser test" });

  const projectId = created.body.project.id;

  // Generate the key first.
  await request(app)
    .post(`/api/v1/projects/${projectId}/browser-key`)
    .set("Authorization", `Bearer ${token}`);

  // Revoke it.
  const response = await request(app)
    .delete(`/api/v1/projects/${projectId}/browser-key`)
    .set("Authorization", `Bearer ${token}`);

  assert.equal(response.status, 200);

  const project = await Project.findById(projectId)
    .select("+browserKeyHash");

  assert.equal(project.browserKeyHash, undefined);
  assert.equal(project.browserKeyPrefix, undefined);
});
