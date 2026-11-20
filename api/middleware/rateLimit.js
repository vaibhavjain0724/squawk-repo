const { getRedisClient } = require("../redis");

const RATE_LIMIT_SCRIPT = `
  local count = redis.call("INCR", KEYS[1])

  if count == 1 then
    redis.call("PEXPIRE", KEYS[1], ARGV[1])
  end

  local ttl = redis.call("PTTL", KEYS[1])

  return { count, ttl }
`;

function readPositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);

  return Number.isInteger(parsed) && parsed > 0
    ? parsed
    : fallback;
}

function rateLimitIngestion(req, res, next) {
  // Identify the credential type set by ingestAuth middleware.
  const isBrowser = req.credentialType === "browser";

  // Server SDK limit.
  const defaultLimit = readPositiveInteger(
    process.env.RATE_LIMIT_MAX,
    100
  );

  // Browser SDK gets its own configurable limit.
  const maxRequests = isBrowser
    ? readPositiveInteger(
        process.env.BROWSER_RATE_LIMIT_MAX,
        defaultLimit
      )
    : defaultLimit;

  // Both SDKs use the same time-window duration.
  const windowMs = readPositiveInteger(
    process.env.RATE_LIMIT_WINDOW_MS,
    60_000
  );

  const window = Math.floor(Date.now() / windowMs);

  const projectId = req.project._id.toString();

  // Server keeps the existing Redis key format.
  // Browser gets a separate Redis key.
  const credentialScope = isBrowser ? "browser:" : "";

  const key =
    `ratelimit:project:${projectId}:${credentialScope}${window}`;

  Promise.resolve()
    .then(() =>
      getRedisClient().eval(RATE_LIMIT_SCRIPT, {
        keys: [key],
        arguments: [String(windowMs)]
      })
    )
    .then(([count]) => {
      // Allow requests while the counter is within the limit.
      if (Number(count) <= maxRequests) {
        return next();
      }

      // Calculate when the current rate-limit window ends.
      const nextWindowAt = (window + 1) * windowMs;

      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((nextWindowAt - Date.now()) / 1000)
      );

      res.set("Retry-After", String(retryAfterSeconds));

      return res.status(429).json({
        error: "Too many ingestion requests. Try again later."
      });
    })
    .catch(() => {
      // Fail closed if Redis is unavailable.
      return res.status(503).json({
        error: "Rate limiting is temporarily unavailable."
      });
    });
}

module.exports = {
  rateLimitIngestion,
  RATE_LIMIT_SCRIPT
};