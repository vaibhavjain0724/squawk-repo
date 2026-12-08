let client = null;

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/**
 * Initialize the Squawk browser SDK client.
 */
export function init(options = {}) {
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
    retryDelayMs,
    captureUnhandledErrors,
    captureUnhandledRejections,
    onEvent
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

  const resolvedEnvironment = environment ?? "production";
  const resolvedRelease = release ?? null;
  const resolvedTimeout = timeoutMs ?? 5000;
  const resolvedRetries = maxRetries ?? 2;
  const resolvedRetryDelay = retryDelayMs ?? 250;
  const resolvedCaptureErrors = captureUnhandledErrors ?? true;
  const resolvedCaptureRejections = captureUnhandledRejections ?? true;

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

  if (typeof resolvedCaptureErrors !== "boolean") {
    throw new Error("Squawk: captureUnhandledErrors must be a boolean");
  }

  if (typeof resolvedCaptureRejections !== "boolean") {
    throw new Error("Squawk: captureUnhandledRejections must be a boolean");
  }

  if (onEvent !== undefined && onEvent !== null && typeof onEvent !== "function") {
    throw new Error("Squawk: onEvent must be a function");
  }

  client = {
    apiKey: apiKey.trim(),
    endpoint: parsedEndpoint.toString(),
    environment: resolvedEnvironment.trim(),
    release: resolvedRelease,
    timeoutMs: resolvedTimeout,
    maxRetries: resolvedRetries,
    retryDelayMs: resolvedRetryDelay,
    captureUnhandledErrors: resolvedCaptureErrors,
    captureUnhandledRejections: resolvedCaptureRejections,
    onEvent: onEvent ?? null,
    user: null,
    context: {}
  };

  return client;
}

/**
 * Return the active Squawk client configuration or throw if uninitialized.
 */
export function getClient() {
  if (!client) {
    throw new Error(
      "Squawk has not been initialized. Call Squawk.init() first."
    );
  }

  return client;
}

/**
 * Reset the active client (used by teardown and tests).
 */
export function resetClient() {
  client = null;
}

/**
 * Attach or clear user metadata on subsequent events.
 */
export function setUser(user) {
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

/**
 * Merge persistent context metadata onto subsequent events.
 */
export function setContext(context) {
  const config = getClient();

  if (!isPlainObject(context)) {
    throw new TypeError("Squawk: context must be an object");
  }

  config.context = {
    ...config.context,
    ...context
  };
}
