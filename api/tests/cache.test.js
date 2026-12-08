const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");

const { setRedisClientForTests } = require("../redis");
const { resolveWorkerCount } = require("../server");
const {
  getJson,
  setJson,
  getProjectCacheVersion,
  invalidateProjectCache,
  invalidateUserProjectsCache,
  userProjectsKey,
  issuesListKey
} = require("../services/cache");

function createCacheRedisMock() {
  const store = new Map();
  let shouldFail = false;

  return {
    isReady: true,
    async get(key) {
      if (shouldFail) throw new Error("Redis unavailable");
      return store.has(key) ? store.get(key) : null;
    },
    async set(key, value) {
      if (shouldFail) throw new Error("Redis unavailable");
      store.set(key, value);
      return "OK";
    },
    async del(key) {
      if (shouldFail) throw new Error("Redis unavailable");
      store.delete(key);
      return 1;
    },
    async incr(key) {
      if (shouldFail) throw new Error("Redis unavailable");
      const next = Number.parseInt(store.get(key) || "0", 10) + 1;
      store.set(key, String(next));
      return next;
    },
    async expire() {
      return 1;
    },
    failRequests() {
      shouldFail = true;
    }
  };
}

afterEach(() => {
  setRedisClientForTests(null);
  delete process.env.CLUSTER_WORKERS;
  delete process.env.WEB_CONCURRENCY;
});

test("resolveWorkerCount respects CLUSTER_WORKERS and defaults conservatively", () => {
  delete process.env.CLUSTER_WORKERS;
  delete process.env.WEB_CONCURRENCY;
  const defaultCount = resolveWorkerCount();
  assert.ok(defaultCount >= 1 && defaultCount <= 2);

  process.env.CLUSTER_WORKERS = "4";
  assert.equal(resolveWorkerCount(), 4);

  process.env.CLUSTER_WORKERS = "1";
  assert.equal(resolveWorkerCount(), 1);
});

test("cache stores, retrieves, and invalidates user projects and versioned project issues", async () => {
  const mock = createCacheRedisMock();
  setRedisClientForTests(mock);

  const projKey = userProjectsKey("user_1");
  await setJson(projKey, { projects: [{ id: "p1", name: "Web" }] }, 60);
  assert.deepEqual(await getJson(projKey), {
    projects: [{ id: "p1", name: "Web" }]
  });

  await invalidateUserProjectsCache("user_1");
  assert.equal(await getJson(projKey), null);

  const v0 = await getProjectCacheVersion("p1");
  assert.equal(v0, "0");

  const listKeyV0 = issuesListKey("p1", v0, "open", 1, 20);
  await setJson(listKeyV0, { issues: [{ id: "i1" }] }, 30);
  assert.deepEqual(await getJson(listKeyV0), { issues: [{ id: "i1" }] });

  await invalidateProjectCache("p1");
  const v1 = await getProjectCacheVersion("p1");
  assert.equal(v1, "1");
  assert.equal(await getJson(issuesListKey("p1", v1, "open", 1, 20)), null);
});

test("cache fails open when Redis throws or is unavailable", async () => {
  const mock = createCacheRedisMock();
  mock.failRequests();
  setRedisClientForTests(mock);

  await setJson("k", { ok: true }, 30);
  assert.equal(await getJson("k"), null);
  assert.equal(await getProjectCacheVersion("p1"), "0");
  await invalidateProjectCache("p1");
  await invalidateUserProjectsCache("u1");
});
