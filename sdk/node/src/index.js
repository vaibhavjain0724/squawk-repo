const { init, getClient } = require("./client");
const { buildEvent } = require("./capture");
const { sendEvent } = require("./transport");

async function captureException(error, context = {}) {
  const config = getClient();

  const event = buildEvent(error, config, context);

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

module.exports = {
  init,
  captureException
};