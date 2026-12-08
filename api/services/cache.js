const { getRedisClient } = require("../redis");

const PROJECTS_TTL_SECONDS = 60;
const ISSUES_TTL_SECONDS = 30;
const VERSION_TTL_SECONDS = 86400;

function getCacheClient() {
  try {
    const client = getRedisClient();
    if (
      typeof client?.get !== "function" ||
      typeof client?.set !== "function"
    ) {
      return null;
    }
    return client;
  } catch {
    return null;
  }
}

async function getJson(key) {
  const client = getCacheClient();
  if (!client) return null;

  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function setJson(key, value, ttlSeconds) {
  const client = getCacheClient();
  if (!client) return;

  try {
    await client.set(key, JSON.stringify(value), { EX: ttlSeconds });
  } catch {
    // Fail open: cache write errors must never break dashboard requests.
  }
}

async function getProjectCacheVersion(projectId) {
  const client = getCacheClient();
  if (!client) return "0";

  try {
    const version = await client.get(`cache:ver:project:${projectId}`);
    return version || "0";
  } catch {
    return "0";
  }
}

async function invalidateProjectCache(projectId) {
  const client = getCacheClient();
  if (!client || typeof client.incr !== "function") return;

  try {
    const key = `cache:ver:project:${projectId}`;
    await client.incr(key);
    if (typeof client.expire === "function") {
      await client.expire(key, VERSION_TTL_SECONDS);
    }
  } catch {
    // Fail open.
  }
}

async function invalidateUserProjectsCache(userId) {
  const client = getCacheClient();
  if (!client || typeof client.del !== "function") return;

  try {
    await client.del(`cache:projects:user:${userId}`);
  } catch {
    // Fail open.
  }
}

function userProjectsKey(userId) {
  return `cache:projects:user:${userId}`;
}

function issuesListKey(projectId, version, status, page, limit) {
  return `cache:issues:project:${projectId}:v${version}:${status || "all"}:${page}:${limit}`;
}

function issueDetailKey(projectId, version, issueId) {
  return `cache:issue:project:${projectId}:v${version}:${issueId}`;
}

module.exports = {
  PROJECTS_TTL_SECONDS,
  ISSUES_TTL_SECONDS,
  getJson,
  setJson,
  getProjectCacheVersion,
  invalidateProjectCache,
  invalidateUserProjectsCache,
  userProjectsKey,
  issuesListKey,
  issueDetailKey
};
