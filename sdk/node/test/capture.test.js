
const { test } = require("node:test");
const assert = require("node:assert/strict");

const Squawk = require("../src");

test("SDK rejects capture before initialization", async () => {
  await assert.rejects(
    () => Squawk.captureException(new Error("Test")),
    /not been initialized/
  );
});

test("SDK successfully sends an event", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(
      url,
      "http://localhost:2005/api/v1/ingest"
    );

    assert.equal(options.method, "POST");

    assert.equal(
      options.headers["X-Squawk-Key"],
      "sq_test_key"
    );

    return {
      ok: true,
      status: 202
    };
  });

  Squawk.init({
    apiKey: "sq_test_key",
    environment: "test"
  });

  const result = await Squawk.captureException(
    new TypeError("Something broke")
  );

  assert.equal(result.status, "sent");
  assert.equal(result.httpStatus, 202);
  assert.ok(result.eventId);
});

test("SDK retries when backend returns 503", async (t) => {
  let calls = 0;

  t.mock.method(globalThis, "fetch", async () => {
    calls++;

    if (calls === 1) {
      return {
        ok: false,
        status: 503
      };
    }

    return {
      ok: true,
      status: 202
    };
  });

  Squawk.init({
    apiKey: "sq_test_key",
    maxRetries: 1,
    retryDelayMs: 0
  });

  const result = await Squawk.captureException(
    new Error("Database unavailable")
  );

  assert.equal(result.status, "sent");
  assert.equal(calls, 2);
});

test("SDK does not retry invalid API key responses", async (t) => {
  let calls = 0;

  t.mock.method(globalThis, "fetch", async () => {
    calls++;

    return {
      ok: false,
      status: 401
    };
  });

  Squawk.init({
    apiKey: "invalid_key",
    maxRetries: 2,
    retryDelayMs: 0
  });

  const result = await Squawk.captureException(
    new Error("Test error")
  );

  assert.equal(result.status, "failed");
  assert.equal(calls, 1);
});

test("SDK rejects non-Error values", async () => {
  await assert.rejects(
    () => Squawk.captureException("not an error"),
    /expects an Error object/
  );
});
test("SDK retries after a network failure", async (t) => {
  let calls = 0;

  t.mock.method(globalThis, "fetch", async () => {
    calls++;

    if (calls === 1) {
      throw new Error("Network connection failed");
    }

    return {
      ok: true,
      status: 202
    };
  });

  Squawk.init({
    apiKey: "sq_test_key",
    maxRetries: 1,
    retryDelayMs: 0
  });

  const result = await Squawk.captureException(
    new Error("Network test")
  );

  assert.equal(result.status, "sent");
  assert.equal(calls, 2);
});
test("SDK returns failure after exhausting network retries", async (t) => {
  let calls = 0;

  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    throw new Error("Network connection failed");
  });

  Squawk.init({
    apiKey: "sq_test_key",
    maxRetries: 2,
    retryDelayMs: 0
  });

  const result = await Squawk.captureException(
    new Error("Network test")
  );

  assert.equal(result.status, "failed");
  assert.equal(calls, 3);
});