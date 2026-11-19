const REQUIRED_METHODS = [
  "init",
  "captureException",
  "captureMessage",
  "setUser",
  "setContext",
];

export function resolveBrowserSdk(globalObject = globalThis) {
  const sdk = globalObject.Squawk;

  if (!sdk) {
    throw new Error(
      "Browser SDK not found. Load the browser SDK bundle so it exposes window.Squawk."
    );
  }

  const missing = REQUIRED_METHODS.filter((method) => typeof sdk[method] !== "function");
  if (missing.length) {
    throw new Error(`Browser SDK is missing: ${missing.join(", ")}`);
  }

  return sdk;
}

export function createSdkBridge(sdk) {
  if (!sdk) throw new Error("A browser SDK instance is required.");

  return {
    init(config) {
      sdk.init(config);
      sdk.setUser({ id: "browser-demo-user" });
      sdk.setContext({
        demo: "browser-sdk",
        page: globalThis.location?.pathname || "/",
      });
    },
    captureException(error, context) {
      return sdk.captureException(error, context);
    },
    captureMessage(message, context) {
      return sdk.captureMessage(message, context);
    },
  };
}

export function summarizeResult(result) {
  return {
    eventId: result?.eventId || null,
    delivery: result?.status || "unknown",
    httpStatus: result?.httpStatus || null,
    message: result?.reason || null,
  };
}
