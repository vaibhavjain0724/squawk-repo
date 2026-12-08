const { getTimescalePool } = require("../timescale");
const {
  getJson,
  setJson,
  getProjectCacheVersion
} = require("./cache");

const ANALYTICS_TTL_SECONDS = 30;

const RANGE_CONFIG = {
  "24h": { interval: "24 hours", bucket: "1 hour", label: "Last 24 hours" },
  "7d": { interval: "7 days", bucket: "6 hours", label: "Last 7 days" },
  "30d": { interval: "30 days", bucket: "1 day", label: "Last 30 days" }
};

function resolveRange(range) {
  return RANGE_CONFIG[range] ? range : "24h";
}

function analyticsCacheKey(projectId, version, range) {
  return `cache:analytics:project:${projectId}:v${version}:${range}`;
}

/**
 * Record an ingested error event into TimescaleDB (fail-open).
 */
async function recordErrorMetric({
  projectId,
  issueId,
  event,
  credentialType
}) {
  const pool = getTimescalePool();
  if (!pool) return false;

  try {
    await pool.query(
      `INSERT INTO error_events (
        time, event_id, project_id, issue_id, type, environment, release, credential_type, url
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        event.timestamp || new Date().toISOString(),
        event.eventId,
        String(projectId),
        String(issueId),
        event.type,
        event.environment || "development",
        event.release || null,
        credentialType || "server",
        event.url || null
      ]
    );
    return true;
  } catch (error) {
    console.error("TimescaleDB insert failed:", error.message);
    return false;
  }
}

/**
 * Query time-series and breakdown analytics from TimescaleDB for a project.
 */
async function getProjectAnalytics(projectId, requestedRange = "24h") {
  const range = resolveRange(requestedRange);
  const { interval, bucket, label } = RANGE_CONFIG[range];
  const pid = String(projectId);

  const cacheVersion = await getProjectCacheVersion(pid);
  const cacheKey = analyticsCacheKey(pid, cacheVersion, range);
  const cached = await getJson(cacheKey);
  if (cached) {
    return cached;
  }

  const pool = getTimescalePool();
  if (!pool) {
    return {
      available: false,
      range,
      label,
      summary: { totalEvents: 0, uniqueIssues: 0, serverEvents: 0, browserEvents: 0 },
      timeseries: [],
      byType: [],
      byEnvironment: [],
      byCredentialType: []
    };
  }

  const [seriesRes, typeRes, envRes, credRes, summaryRes] = await Promise.all([
    pool.query(
      `SELECT
        time_bucket($1::interval, time) AS bucket,
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE credential_type = 'server')::int AS server_count,
        COUNT(*) FILTER (WHERE credential_type = 'browser')::int AS browser_count
      FROM error_events
      WHERE project_id = $2
        AND time >= NOW() - $3::interval
      GROUP BY bucket
      ORDER BY bucket ASC`,
      [bucket, pid, interval]
    ),
    pool.query(
      `SELECT type AS label, COUNT(*)::int AS count
      FROM error_events
      WHERE project_id = $1
        AND time >= NOW() - $2::interval
      GROUP BY type
      ORDER BY count DESC
      LIMIT 8`,
      [pid, interval]
    ),
    pool.query(
      `SELECT environment AS label, COUNT(*)::int AS count
      FROM error_events
      WHERE project_id = $1
        AND time >= NOW() - $2::interval
      GROUP BY environment
      ORDER BY count DESC
      LIMIT 8`,
      [pid, interval]
    ),
    pool.query(
      `SELECT credential_type AS label, COUNT(*)::int AS count
      FROM error_events
      WHERE project_id = $1
        AND time >= NOW() - $2::interval
      GROUP BY credential_type
      ORDER BY count DESC`,
      [pid, interval]
    ),
    pool.query(
      `SELECT
        COUNT(*)::int AS total_events,
        COUNT(DISTINCT issue_id)::int AS unique_issues,
        COUNT(*) FILTER (WHERE credential_type = 'server')::int AS server_events,
        COUNT(*) FILTER (WHERE credential_type = 'browser')::int AS browser_events
      FROM error_events
      WHERE project_id = $1
        AND time >= NOW() - $2::interval`,
      [pid, interval]
    )
  ]);

  const summaryRow = summaryRes.rows[0] || {};
  const payload = {
    available: true,
    range,
    label,
    summary: {
      totalEvents: summaryRow.total_events || 0,
      uniqueIssues: summaryRow.unique_issues || 0,
      serverEvents: summaryRow.server_events || 0,
      browserEvents: summaryRow.browser_events || 0
    },
    timeseries: seriesRes.rows.map((row) => ({
      bucket: new Date(row.bucket).toISOString(),
      total: row.total,
      server: row.server_count,
      browser: row.browser_count
    })),
    byType: typeRes.rows,
    byEnvironment: envRes.rows,
    byCredentialType: credRes.rows
  };

  await setJson(cacheKey, payload, ANALYTICS_TTL_SECONDS);
  return payload;
}

module.exports = {
  resolveRange,
  recordErrorMetric,
  getProjectAnalytics
};
