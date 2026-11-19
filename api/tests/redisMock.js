function createRedisMock() {
  const counters = new Map();
  let shouldFail = false;
  let evalCalls = 0;

  function readCounter(key) {
    const current = counters.get(key);
    if (!current || current.expiresAt <= Date.now()) {
      counters.delete(key);
      return null;
    }

    return current;
  }

  return {
    isReady: true,
    async eval(_script, { keys, arguments: args }) {
      evalCalls++;
      if (shouldFail) throw new Error("Redis is unavailable");

      const key = keys[0];
      const windowMs = Number(args[0]);
      const counter = readCounter(key) || {
        count: 0,
        expiresAt: Date.now() + windowMs
      };

      counter.count++;
      counters.set(key, counter);

      return [counter.count, Math.max(0, counter.expiresAt - Date.now())];
    },
    failRequests() {
      shouldFail = true;
    },
    getEvalCalls() {
      return evalCalls;
    }
  };
}

module.exports = { createRedisMock };
