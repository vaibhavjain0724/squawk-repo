const { randomUUID } = require("node:crypto");

function buildEvent(error, config, context = {}) {
  if (!(error instanceof Error)) {
    throw new TypeError("Squawk: captureException expects an Error object");
  }

  return {
    eventId: randomUUID(),
    type: error.name || "Error",
    message: error.message,
    stack: error.stack || null,
    url: context.url || null,
    environment: config.environment,
    release: config.release,
    timestamp: new Date().toISOString()
  };
}

module.exports = { buildEvent };