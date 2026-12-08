const { Pool } = require("pg");

let pool = null;

function createTimescalePool() {
  const url = process.env.TIMESCALE_URL;
  if (!url) {
    return null;
  }

  const requiresSsl = url.includes("sslmode=require");
  const connectionString = url.replace(/[?&]sslmode=[^&]+/, (match) =>
    match.startsWith("?") ? "?" : ""
  ).replace(/\?$/, "");

  const pgPool = new Pool({
    connectionString,
    ...(requiresSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });

  pgPool.on("error", () => {
    console.error("TimescaleDB pool error");
  });

  return pgPool;
}

async function ensureSchema(pgPool) {
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS error_events (
      time TIMESTAMPTZ NOT NULL,
      event_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      issue_id TEXT NOT NULL,
      type TEXT NOT NULL,
      environment TEXT NOT NULL,
      release TEXT,
      credential_type TEXT NOT NULL,
      url TEXT
    );
  `);

  try {
    await pgPool.query(
      "SELECT create_hypertable('error_events', 'time', if_not_exists => TRUE);"
    );
  } catch (error) {
    // Allow plain PostgreSQL fallback if timescaledb extension is unavailable.
    if (!/create_hypertable|timescaledb/i.test(error.message)) {
      throw error;
    }
  }

  await pgPool.query(`
    CREATE INDEX IF NOT EXISTS idx_error_events_project_time
    ON error_events (project_id, time DESC);
  `);
}

async function connectTimescale() {
  if (!process.env.TIMESCALE_URL) {
    return null;
  }

  if (!pool) {
    pool = createTimescalePool();
  }

  await ensureSchema(pool);
  return pool;
}

function getTimescalePool() {
  return pool;
}

async function closeTimescale() {
  if (pool) {
    const active = pool;
    pool = null;
    await active.end();
  }
}

function setTimescalePoolForTests(testPool) {
  pool = testPool;
}

module.exports = {
  connectTimescale,
  getTimescalePool,
  closeTimescale,
  setTimescalePoolForTests
};
