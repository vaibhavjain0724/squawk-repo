import { test, afterEach } from "node:test";
import assert from "node:assert/strict";

import Squawk, {
  init,
  teardown,
  captureException,
  captureMessage,
  setUser,
  setContext
} from "../src/index.js";

const originalWindowDesc = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
const originalDocumentDesc = Object.getOwnPropertyDescriptor(globalThis, "document");

function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true
  });
}

function restoreGlobal(name, desc) {
  if (desc === undefined) {
    delete globalThis[name];
  } else {
    Object.defineProperty(globalThis, name, desc);
  }
}

function restoreGlobals() {
  restoreGlobal("window", originalWindowDesc);
  restoreGlobal("navigator", originalNavigatorDesc);
  restoreGlobal("document", originalDocumentDesc);
}

afterEach(() => {
  teardown();
  restoreGlobals();
});

test("rejects capture before initialization", async () => {
  await assert.rejects(
    () => captureException(new Error("Boom")),
    /not been initialized/
  );
});

test("validates init options", () => {
  assert.throws(() => init({}), /apiKey is required/);
  assert.throws(() => init({ apiKey: "sq_1", endpoint: "ftp://bad" }), /HTTP or HTTPS/);
  assert.throws(() => init({ apiKey: "sq_1", timeoutMs: -1 }), /positive number/);
  assert.throws(
    () => init({ apiKey: "sq_1", captureUnhandledErrors: "yes" }),
    /must be a boolean/
  );
});

test("captures exception with browser metadata, user, and context", async (t) => {
  setGlobal("window", {
    location: { href: "https://app.example.com/checkout?step=2" },
    innerWidth: 1440,
    innerHeight: 900,
    addEventListener() {},
    removeEventListener() {}
  });
  setGlobal("navigator", { userAgent: "SquawkTestBrowser/1.0" });
  setGlobal("document", { referrer: "https://app.example.com/cart" });

  let capturedBody;

  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "http://localhost:2005/api/v1/ingest");
    assert.equal(options.method, "POST");
    assert.equal(options.keepalive, true);
    assert.equal(options.headers["X-Squawk-Key"], "sq_browser_key");

    capturedBody = JSON.parse(options.body);
    return { ok: true, status: 202 };
  });

  init({
    apiKey: "sq_browser_key",
    environment: "staging",
    release: "web@1.2.3"
  });
  setUser({ id: "u_42", email: "user@example.com" });
  setContext({ feature: "checkout" });

  const result = await captureException(new TypeError("Cannot read property"), {
    step: "payment"
  });

  assert.equal(result.status, "sent");
  assert.equal(result.httpStatus, 202);
  assert.ok(result.eventId);

  assert.equal(capturedBody.type, "TypeError");
  assert.equal(capturedBody.message, "Cannot read property");
  assert.equal(capturedBody.url, "https://app.example.com/checkout?step=2");
  assert.equal(capturedBody.environment, "staging");
  assert.equal(capturedBody.release, "web@1.2.3");
  assert.deepEqual(capturedBody.user, { id: "u_42", email: "user@example.com" });
  assert.equal(capturedBody.context.userAgent, "SquawkTestBrowser/1.0");
  assert.equal(capturedBody.context.referrer, "https://app.example.com/cart");
  assert.deepEqual(capturedBody.context.viewport, { width: 1440, height: 900 });
  assert.equal(capturedBody.context.feature, "checkout");
  assert.equal(capturedBody.context.step, "payment");
});

test("normalizes non-Error values and truncates oversized fields", async (t) => {
  let capturedBody;

  t.mock.method(globalThis, "fetch", async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, status: 202 };
  });

  init({ apiKey: "sq_browser_key" });

  const longMessage = "x".repeat(6000);
  const res = await captureException(longMessage);

  assert.equal(res.status, "sent");
  assert.equal(capturedBody.type, "Error");
  assert.equal(capturedBody.message.length, 5000);
});

test("captureMessage sends Message event", async (t) => {
  let capturedBody;

  t.mock.method(globalThis, "fetch", async (_url, options) => {
    capturedBody = JSON.parse(options.body);
    return { ok: true, status: 202 };
  });

  init({ apiKey: "sq_browser_key" });
  const res = await captureMessage("Payment gateway slow", { latencyMs: 1200 });

  assert.equal(res.status, "sent");
  assert.equal(capturedBody.type, "Message");
  assert.equal(capturedBody.message, "Payment gateway slow");
  assert.equal(capturedBody.stack, null);
  assert.equal(capturedBody.context.latencyMs, 1200);
});

test("retries on 503 and stops on permanent 400", async (t) => {
  let calls = 0;

  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    if (calls === 1) {
      return { ok: false, status: 503 };
    }
    return { ok: true, status: 202 };
  });

  init({
    apiKey: "sq_browser_key",
    maxRetries: 2,
    retryDelayMs: 1
  });

  const okRes = await Squawk.captureException(new Error("Transient"));
  assert.equal(okRes.status, "sent");
  assert.equal(calls, 2);

  calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return { ok: false, status: 400 };
  });

  const failRes = await Squawk.captureException(new Error("Bad payload"));
  assert.equal(failRes.status, "failed");
  assert.equal(calls, 1);
});

test("installs and cleans up global error and unhandledrejection handlers", async (t) => {
  const listeners = new Map();

  setGlobal("window", {
    location: { href: "https://app.example.com/" },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type, fn) {
      if (listeners.get(type) === fn) {
        listeners.delete(type);
      }
    }
  });

  const sentPayloads = [];
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    sentPayloads.push(JSON.parse(options.body));
    return { ok: true, status: 202 };
  });

  init({ apiKey: "sq_browser_key" });

  assert.ok(listeners.has("error"));
  assert.ok(listeners.has("unhandledrejection"));

  listeners.get("error")({
    error: new ReferenceError("x is not defined"),
    filename: "app.js",
    lineno: 12,
    colno: 4
  });

  listeners.get("unhandledrejection")({
    reason: "Promise failed"
  });

  // Allow microtasks/fetch promises to settle
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(sentPayloads.length, 2);
  assert.equal(sentPayloads[0].type, "ReferenceError");
  assert.equal(sentPayloads[0].context.mechanism, "window.onerror");
  assert.equal(sentPayloads[0].context.filename, "app.js");
  assert.equal(sentPayloads[1].type, "Error");
  assert.equal(sentPayloads[1].message, "Promise failed");
  assert.equal(sentPayloads[1].context.mechanism, "unhandledrejection");

  teardown();
  assert.equal(listeners.size, 0);
});
