import {
  init as initClient,
  getClient,
  resetClient,
  setUser,
  setContext
} from "./client.js";
import {
  buildEvent,
  buildMessageEvent
} from "./capture.js";
import { sendEvent } from "./transport.js";
import {
  installGlobalHandlers,
  uninstallGlobalHandlers
} from "./handlers.js";

async function deliverEvent(event, config) {
  let outcome;

  try {
    const status = await sendEvent(event, config);

    outcome = {
      eventId: event.eventId,
      status: "sent",
      httpStatus: status
    };
  } catch (error) {
    outcome = {
      eventId: event.eventId,
      status: "failed",
      reason: error.message
    };
  }

  if (typeof config.onEvent === "function") {
    try {
      config.onEvent(outcome, event);
    } catch {
      // Never let user telemetry callbacks break event delivery.
    }
  }

  return outcome;
}

/**
 * Initialize the Squawk browser SDK and register global error listeners.
 */
export function init(options = {}) {
  const config = initClient(options);
  installGlobalHandlers(config, captureException);
  return config;
}

/**
 * Capture an Error or thrown value and send it to Squawk.
 */
export async function captureException(error, context = {}) {
  const config = getClient();
  const event = buildEvent(error, config, context);

  return deliverEvent(event, config);
}

/**
 * Capture a log/diagnostic message and send it to Squawk.
 */
export async function captureMessage(message, context = {}) {
  const config = getClient();
  const event = buildMessageEvent(message, config, context);

  return deliverEvent(event, config);
}

/**
 * Unregister global listeners and reset the SDK client.
 */
export function teardown() {
  uninstallGlobalHandlers();
  resetClient();
}

export { setUser, setContext };

const Squawk = {
  init,
  teardown,
  captureException,
  captureMessage,
  setUser,
  setContext
};

if (typeof globalThis.window !== "undefined" && !globalThis.window.Squawk) {
  globalThis.window.Squawk = Squawk;
}

export default Squawk;
