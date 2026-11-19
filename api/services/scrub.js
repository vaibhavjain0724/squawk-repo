
const SENSITIVE_KEYS =
  /password|passwd|token|secret|authorization|cookie|api.?key/i;

function scrubText(value) {
  return value
    .replace(
      /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
      "Bearer [REDACTED]"
    )
    .replace(
      /\b(password|token|secret|api_key)\s*[:=]\s*["']?[^"',\s]+/gi,
      "$1=[REDACTED]"
    );
}

function scrubValue(value, depth = 0) {
  if (depth > 4) {
    return "[MAX_DEPTH]";
  }

  if (typeof value === "string") {
    return scrubText(value.slice(0, 2000));
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, 50)
      .map(item => scrubValue(item, depth + 1));
  }

  if (value && typeof value === "object") {
    const result = {};

    for (const [key, item] of Object.entries(value)) {
      if (SENSITIVE_KEYS.test(key)) {
        result[key] = "[REDACTED]";
      } else {
        result[key] = scrubValue(item, depth + 1);
      }
    }

    return result;
  }

  return value;
}

function scrubEvent(event) {
  return {
    ...event,
    message: scrubText(event.message),
    stack: event.stack ? scrubText(event.stack) : null,
    url: event.url ? scrubText(event.url) : null,
    user: event.user ? scrubValue(event.user) : null,
    context: event.context ? scrubValue(event.context) : null
  };
}

module.exports = { scrubEvent };
