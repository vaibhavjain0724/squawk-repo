
let client = null;

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function init(options = {}) {
  if (!isPlainObject(options)) {
    throw new TypeError("Squawk: options must be an object");
  }

  const {
    apiKey,
    endpoint,
    environment,
    release,
    timeoutMs,
    maxRetries,
    retryDelayMs
  } = options;

  if (typeof apiKey !== "string" || !apiKey.trim()) {
    throw new Error("Squawk: apiKey is required");
  }

  const resolvedEndpoint =
    endpoint ?? "http://localhost:2005/api/v1/ingest";

  if (typeof resolvedEndpoint !== "string") {
    throw new Error("Squawk: endpoint must be a string");
  }

  let parsedEndpoint;

  try {
    parsedEndpoint = new URL(resolvedEndpoint);
  } catch {
    throw new Error("Squawk: endpoint must be a valid URL");
  }

  if (
    parsedEndpoint.protocol !== "http:" &&
    parsedEndpoint.protocol !== "https:"
  ) {
    throw new Error("Squawk: endpoint must use HTTP or HTTPS");
  }

  const resolvedEnvironment = environment ?? "development";
  const resolvedRelease = release ?? null;
  const resolvedTimeout = timeoutMs ?? 5000;
  const resolvedRetries = maxRetries ?? 2;
  const resolvedRetryDelay = retryDelayMs ?? 250;

  if (
    typeof resolvedEnvironment !== "string" ||
    !resolvedEnvironment.trim()
  ) {
    throw new Error("Squawk: environment must be a non-empty string");
  }

  if (
    resolvedRelease !== null &&
    typeof resolvedRelease !== "string"
  ) {
    throw new Error("Squawk: release must be a string or null");
  }

  if (
    typeof resolvedTimeout !== "number" ||
    !Number.isFinite(resolvedTimeout) ||
    resolvedTimeout <= 0
  ) {
    throw new Error("Squawk: timeoutMs must be a positive number");
  }

  if (
    !Number.isInteger(resolvedRetries) ||
    resolvedRetries < 0
  ) {
    throw new Error("Squawk: maxRetries must be a non-negative integer");
  }

  if (
    typeof resolvedRetryDelay !== "number" ||
    !Number.isFinite(resolvedRetryDelay) ||
    resolvedRetryDelay < 0
  ) {
    throw new Error("Squawk: retryDelayMs must be a non-negative number");
  }

  client = {
    apiKey: apiKey.trim(),
    endpoint: parsedEndpoint.toString(),
    environment: resolvedEnvironment,
    release: resolvedRelease,
    timeoutMs: resolvedTimeout,
    maxRetries: resolvedRetries,
    retryDelayMs: resolvedRetryDelay,
    user: null,
    context: {}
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

function setUser(user) {
  const config = getClient();

  if (user === null) {
    config.user = null;
    return;
  }

  if (!isPlainObject(user)) {
    throw new TypeError("Squawk: user must be an object or null");
  }

  config.user = { ...user };
}

function setContext(context) {
  const config = getClient();

  if (!isPlainObject(context)) {
    throw new TypeError("Squawk: context must be an object");
  }

  config.context = {
    ...config.context,
    ...context
  };
}

module.exports = {
  init,
  getClient,
  setUser,
  setContext
};
