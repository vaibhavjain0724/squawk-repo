
const {
  init,
  getClient,
  setUser,
  setContext
} = require("./client");

const {
  buildEvent,
  buildMessageEvent
} = require("./capture");

const { sendEvent } = require("./transport");
const { createExpressErrorHandler } = require("./express");

async function deliverEvent(event, config) {
  try {
    const status = await sendEvent(event, config);

    return {
      eventId: event.eventId,
      status: "sent",
      httpStatus: status
    };
  } catch (error) {
    return {
      eventId: event.eventId,
      status: "failed",
      reason: error.message
    };
  }
}

async function captureException(error, context = {}) {
  const config = getClient();
  const event = buildEvent(error, config, context);

  return deliverEvent(event, config);
}

async function captureMessage(message, context = {}) {
  const config = getClient();
  const event = buildMessageEvent(message, config, context);

  return deliverEvent(event, config);
}

const expressErrorHandler = createExpressErrorHandler(
  captureException
);

module.exports = {
  init,
  captureException,
  captureMessage,
  setUser,
  setContext,
  expressErrorHandler
};
