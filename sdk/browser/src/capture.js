const MAX_TYPE_LENGTH = 100;
const MAX_MESSAGE_LENGTH = 5000;
const MAX_STACK_LENGTH = 20000;
const MAX_URL_LENGTH = 2000;

function truncate(value, maxLength) {
  if (typeof value !== "string") {
    return null;
  }

  return value.length > maxLength ? value.slice(0, maxLength) : value;
}

function generateEventId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
    return [
      hex.slice(0, 4).join(""),
      hex.slice(4, 6).join(""),
      hex.slice(6, 8).join(""),
      hex.slice(8, 10).join(""),
      hex.slice(10, 16).join("")
    ].join("-");
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getBrowserDefaults() {
  const win = typeof globalThis.window !== "undefined" ? globalThis.window : null;
  const nav = typeof globalThis.navigator !== "undefined" ? globalThis.navigator : null;
  const doc = typeof globalThis.document !== "undefined" ? globalThis.document : null;

  const url = win?.location?.href ? String(win.location.href) : null;
  const browserContext = {};

  if (nav?.userAgent) {
    browserContext.userAgent = nav.userAgent;
  }

  if (doc?.referrer) {
    browserContext.referrer = doc.referrer;
  }

  if (
    typeof win?.innerWidth === "number" &&
    typeof win?.innerHeight === "number"
  ) {
    browserContext.viewport = {
      width: win.innerWidth,
      height: win.innerHeight
    };
  }

  return { url, browserContext };
}

function buildMetadata(config, context = {}) {
  if (
    context === null ||
    typeof context !== "object" ||
    Array.isArray(context)
  ) {
    throw new TypeError("Squawk: event context must be an object");
  }

  const { url: browserUrl, browserContext } = getBrowserDefaults();

  const combinedContext = {
    ...browserContext,
    ...config.context,
    ...context
  };

  const { user: eventUser, ...eventContext } = combinedContext;
  const user = eventUser ?? config.user;
  const resolvedUrl = truncate(eventContext.url || browserUrl || null, MAX_URL_LENGTH);

  return {
    eventId: generateEventId(),
    url: resolvedUrl,
    environment: config.environment,
    release: config.release,
    timestamp: new Date().toISOString(),
    ...(user ? { user: { ...user } } : {}),
    ...(Object.keys(eventContext).length
      ? { context: eventContext }
      : {})
  };
}

/**
 * Normalize an Error or unknown thrown value into { type, message, stack }.
 */
export function normalizeException(error) {
  if (error instanceof Error) {
    return {
      type: truncate(error.name || "Error", MAX_TYPE_LENGTH),
      message: truncate(error.message || error.name || "Unknown error", MAX_MESSAGE_LENGTH),
      stack: truncate(error.stack || null, MAX_STACK_LENGTH)
    };
  }

  if (typeof error === "string" && error.trim()) {
    return {
      type: "Error",
      message: truncate(error.trim(), MAX_MESSAGE_LENGTH),
      stack: null
    };
  }

  if (error !== null && typeof error === "object") {
    const type =
      typeof error.name === "string" && error.name.trim()
        ? error.name.trim()
        : "Error";
    let message = "Non-Error object thrown";

    if (typeof error.message === "string" && error.message.trim()) {
      message = error.message.trim();
    } else {
      try {
        message = JSON.stringify(error);
      } catch {
        message = String(error);
      }
    }

    return {
      type: truncate(type, MAX_TYPE_LENGTH),
      message: truncate(message, MAX_MESSAGE_LENGTH),
      stack: truncate(typeof error.stack === "string" ? error.stack : null, MAX_STACK_LENGTH)
    };
  }

  return {
    type: "Error",
    message: truncate(String(error ?? "Unknown error"), MAX_MESSAGE_LENGTH),
    stack: null
  };
}

/**
 * Build a Squawk exception event payload.
 */
export function buildEvent(error, config, context = {}) {
  const normalized = normalizeException(error);

  return {
    ...buildMetadata(config, context),
    ...normalized
  };
}

/**
 * Build a Squawk message event payload.
 */
export function buildMessageEvent(message, config, context = {}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new TypeError(
      "Squawk: captureMessage expects a non-empty string"
    );
  }

  return {
    ...buildMetadata(config, context),
    type: "Message",
    message: truncate(message, MAX_MESSAGE_LENGTH),
    stack: null
  };
}
