function shouldRetry(status) {
  return (
    status === 408 ||
    status === 429 ||
    (status >= 500 && status <= 599)
  );
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryDelay(config, attempt) {
  const maxDelay = config.retryDelayMs * (2 ** attempt);
  return Math.random() * maxDelay;
}

function createTimeoutController(timeoutMs) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(new Error("Request timed out")), timeoutMs);

  return {
    signal: controller.signal,
    cleanup: () => clearTimeout(timerId)
  };
}

/**
 * Deliver an event to the Squawk ingestion endpoint with retries and timeout.
 */
export async function sendEvent(event, config) {
  let attempt = 0;

  while (true) {
    let response;
    const { signal, cleanup } = createTimeoutController(config.timeoutMs);

    try {
      response = await globalThis.fetch(config.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Squawk-Key": config.apiKey
        },
        body: JSON.stringify(event),
        keepalive: true,
        signal
      });
    } catch (error) {
      cleanup();

      if (attempt >= config.maxRetries) {
        throw new Error(
          `Squawk: Request failed after ${attempt + 1} attempts: ${error.message}`
        );
      }

      await wait(getRetryDelay(config, attempt));
      attempt++;
      continue;
    }

    cleanup();

    if (response.ok) {
      return response.status;
    }

    if (!shouldRetry(response.status) || attempt >= config.maxRetries) {
      throw new Error(
        `Squawk: Failed to send event. Status: ${response.status}`
      );
    }

    await wait(getRetryDelay(config, attempt));
    attempt++;
  }
}
