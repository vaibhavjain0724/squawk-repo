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
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function rateLimitIngestion(req, res, next) {
  const maxRequests = readPositiveInteger(process.env.RATE_LIMIT_MAX, 100);
  const windowMs = readPositiveInteger(process.env.RATE_LIMIT_WINDOW_MS, 60_000);
  const window = Math.floor(Date.now() / windowMs);
  const key = `ratelimit:project:${req.project._id.toString()}:${window}`;

  Promise.resolve()
    .then(() => getRedisClient().eval(RATE_LIMIT_SCRIPT, {
      keys: [key],
      arguments: [String(windowMs)]
    }))
    .then(([count]) => {
      if (Number(count) <= maxRequests) return next();

      const nextWindowAt = (window + 1) * windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((nextWindowAt - Date.now()) / 1000));

      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({ error: "Too many ingestion requests. Try again later." });
    })
    .catch(() => {
      res.status(503).json({ error: "Rate limiting is temporarily unavailable." });
    });
}

module.exports = { rateLimitIngestion, RATE_LIMIT_SCRIPT };
