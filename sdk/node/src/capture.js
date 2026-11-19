
const { randomUUID } = require("node:crypto");


function buildMetadata(config, context = {}) {
  if (
    context === null ||
    typeof context !== "object" ||
    Array.isArray(context)
  ) {
    throw new TypeError("Squawk: event context must be an object");
  }

  const combinedContext = {
    ...config.context,
    ...context
  };

  const { user: eventUser, ...eventContext } = combinedContext;

  const user = eventUser ?? config.user;

  return {
    eventId: randomUUID(),
    url: eventContext.url || null,
    environment: config.environment,
    release: config.release,
    timestamp: new Date().toISOString(),
    ...(user ? { user: { ...user } } : {}),
    ...(Object.keys(eventContext).length
      ? { context: eventContext }
      : {})
  };
}


function buildEvent(error, config, context = {}) {
  if (!(error instanceof Error)) {
    throw new TypeError(
      "Squawk: captureException expects an Error object"
    );
  }

  return {
    ...buildMetadata(config, context),
    type: error.name || "Error",
    message: error.message,
    stack: error.stack || null
  };
}

function buildMessageEvent(message, config, context = {}) {
  if (typeof message !== "string" || !message.trim()) {
    throw new TypeError(
      "Squawk: captureMessage expects a non-empty string"
    );
  }

  return {
    ...buildMetadata(config, context),
    type: "Message",
    message,
    stack: null
  };
}

module.exports = {
  buildEvent,
  buildMessageEvent
};
