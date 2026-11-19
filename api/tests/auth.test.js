
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_SECRET = "test-secret-that-is-at-least-32-characters";

const app = require("../app");
const { User } = require("../models");

let mongoServer;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  await User.deleteMany({});
});

after(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

test("signup creates a user and hashes the password", async () => {
  const response = await request(app)
    .post("/api/v1/auth/signup")
    .send({
      email: "test@example.com",
      password: "password123",
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.user.email, "test@example.com");

  const user = await User.findOne({ email: "test@example.com" })
    .select("+passwordHash");

  assert.ok(user);
  assert.notEqual(user.passwordHash, "password123");
});

test("signup normalizes email addresses", async () => {
  const response = await request(app)
    .post("/api/v1/auth/signup")
    .send({
      email: "  TEST@EXAMPLE.COM ",
      password: "password123",
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.user.email, "test@example.com");
});

test("signup rejects duplicate emails", async () => {
  await User.create({
    email: "test@example.com",
    passwordHash: "some-hash",
  });

  const response = await request(app)
    .post("/api/v1/auth/signup")
    .send({
      email: "test@example.com",
      password: "password123",
    });

  assert.equal(response.status, 409);
});

test("signup rejects invalid input", async () => {
  const response = await request(app)
    .post("/api/v1/auth/signup")
    .send({
      email: "not-an-email",
      password: "123",
    });

  assert.equal(response.status, 400);
});

test("login returns a token for valid credentials", async () => {
  await request(app)
    .post("/api/v1/auth/signup")
    .send({
      email: "test@example.com",
      password: "password123",
    });

  const response = await request(app)
    .post("/api/v1/auth/login")
    .send({
      email: "TEST@example.com",
      password: "password123",
    });

  assert.equal(response.status, 200);
  assert.ok(response.body.token);
});

test("login rejects incorrect credentials", async () => {
  const response = await request(app)
    .post("/api/v1/auth/login")
    .send({
      email: "unknown@example.com",
      password: "password123",
    });

  assert.equal(response.status, 401);
});

test("protected route rejects requests without a token", async () => {
  const response = await request(app).get("/api/v1/auth/me");

  assert.equal(response.status, 401);
});

test("protected route accepts a valid token", async () => {
  await request(app)
    .post("/api/v1/auth/signup")
    .send({
      email: "test@example.com",
      password: "password123",
    });

  const login = await request(app)
    .post("/api/v1/auth/login")
    .send({
      email: "test@example.com",
      password: "password123",
    });

  const response = await request(app)
    .get("/api/v1/auth/me")
    .set("Authorization", `Bearer ${login.body.token}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.user.email, "test@example.com");
  assert.equal(response.body.user.passwordHash, undefined);
});

test("protected route rejects an invalid token", async () => {
  const response = await request(app)
    .get("/api/v1/auth/me")
    .set("Authorization", "Bearer invalid-token");

  assert.equal(response.status, 401);
});
