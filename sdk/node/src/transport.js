
function shouldRetry(status) {
  return (
    status === 408 ||
    status === 429 ||
    (status >= 500 && status <= 599)
  );
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getRetryDelay(config, attempt) {
  const maxDelay = config.retryDelayMs * (2 ** attempt);

  // Full jitter: random delay between 0 and maxDelay.
  return Math.random() * maxDelay;
}

async function sendEvent(event, config) {
  let attempt = 0;

  while (true) {
    let response;

    try {
      response = await fetch(config.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Squawk-Key": config.apiKey
        },
        body: JSON.stringify(event),
        signal: AbortSignal.timeout(config.timeoutMs)
      });
    } catch (error) {
      // Network failures and timeouts are retryable.
      if (attempt >= config.maxRetries) {
        throw new Error(
          `Squawk: Request failed after ${attempt + 1} attempts: ${error.message}`
        );
      }

      const delay = getRetryDelay(config, attempt);

      await wait(delay);
      attempt++;

      continue;
    }

    // Successful HTTP response.
    if (response.ok) {
      return response.status;
    }

    // Don't retry permanent HTTP errors.
    if (!shouldRetry(response.status) || attempt >= config.maxRetries) {
      throw new Error(
        `Squawk: Failed to send event. Status: ${response.status}`
      );
    }

    const delay = getRetryDelay(config, attempt);

    await wait(delay);
    attempt++;
  }
}

module.exports = { sendEvent };
