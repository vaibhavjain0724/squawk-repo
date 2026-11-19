
let client = null;

function init(options = {}) {
  const {
    apiKey,
    endpoint,
    environment,
    release,
    timeoutMs,
    maxRetries,
    retryDelayMs
  } = options;

  if (!apiKey || typeof apiKey !== "string") {
    throw new Error("Squawk: apiKey is required");
  }

  client = {
    apiKey,
    endpoint: endpoint || "http://localhost:2005/api/v1/ingest",
    environment: environment || "development",
    release: release || null,

    timeoutMs: timeoutMs ?? 5000,
    maxRetries: maxRetries ?? 2,
    retryDelayMs: retryDelayMs ?? 250
  };
}

function getClient() {
  if (!client) {
    throw new Error(
      "Squawk has not been initialized. Call Squawk.init() first."
    );
  }

  return client;
}

module.exports = { init, getClient };
