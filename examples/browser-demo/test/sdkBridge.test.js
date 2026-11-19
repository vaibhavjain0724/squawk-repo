import assert from "node:assert/strict";
import test from "node:test";
import { createSdkBridge, resolveBrowserSdk, summarizeResult } from "../src/sdkBridge.js";

function createSdkDouble() {
  return {
    calls: [],
    init(config) { this.calls.push(["init", config]); },
    setUser(user) { this.calls.push(["setUser", user]); },
    setContext(context) { this.calls.push(["setContext", context]); },
    captureException(error) { return Promise.resolve({ eventId: "event-1", status: "sent", httpStatus: 202, message: error.message }); },
    captureMessage(message) { return Promise.resolve({ eventId: "event-2", status: "sent", httpStatus: 202, message }); },
  };
}

test("rejects an unavailable browser SDK", () => {
  assert.throws(() => resolveBrowserSdk({}), /Browser SDK not found/);
});

test("rejects a partial browser SDK", () => {
  assert.throws(() => resolveBrowserSdk({ Squawk: { init() {} } }), /captureException/);
});

test("initializes the supplied browser SDK and configures demo context", () => {
  const sdk = createSdkDouble();
  const bridge = createSdkBridge(sdk);
  bridge.init({ apiKey: "sq_test", endpoint: "http://localhost:2005/api/v1/ingest", environment: "test", release: null });
  assert.equal(sdk.calls[0][0], "init");
  assert.equal(sdk.calls[1][0], "setUser");
  assert.equal(sdk.calls[2][0], "setContext");
});

test("passes SDK delivery results through to the activity-log shape", async () => {
  const bridge = createSdkBridge(createSdkDouble());
  const result = await bridge.captureException(new Error("demo error"));
  assert.deepEqual(summarizeResult(result), { eventId: "event-1", delivery: "sent", httpStatus: 202, message: null });
});
