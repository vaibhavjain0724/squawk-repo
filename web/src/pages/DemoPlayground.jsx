import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Squawk from "../../../sdk/browser/src/index.js";
import { useProjects } from "../components/ProjectProvider";

const DEFAULT_INGEST_ENDPOINT = `${(
  import.meta.env.VITE_API_URL || "http://localhost:2005"
).replace(/\/$/, "")}/api/v1/ingest`;

function formatTime(iso) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(iso));
}

export default function DemoPlayground() {
  const { selectedProject } = useProjects();
  const [apiKey, setApiKey] = useState("");
  const [endpoint, setEndpoint] = useState(DEFAULT_INGEST_ENDPOINT);
  const [environment, setEnvironment] = useState("browser-demo");
  const [release, setRelease] = useState("demo@1.0.0");
  const [initialized, setInitialized] = useState(false);
  const [initError, setInitError] = useState("");
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    return () => {
      Squawk.teardown();
    };
  }, []);

  function appendLog(entry) {
    setLogs((prev) => [
      {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        ...entry,
      },
      ...prev.slice(0, 24),
    ]);
  }

  function handleInitialize(event) {
    event.preventDefault();
    setInitError("");

    try {
      Squawk.init({
        apiKey: apiKey.trim(),
        endpoint: endpoint.trim(),
        environment: environment.trim() || "browser-demo",
        release: release.trim() || null,
        onEvent(outcome, payload) {
          appendLog({
            kind: payload.type,
            message: payload.message,
            mechanism: payload.context?.mechanism || "manual",
            status: outcome.status,
            httpStatus: outcome.httpStatus,
            eventId: outcome.eventId,
            reason: outcome.reason,
          });
        },
      });

      Squawk.setUser({ id: "demo-user-1", email: "demo@squawk.local" });
      Squawk.setContext({ demoPlayground: true });
      setInitialized(true);

      appendLog({
        kind: "SDK",
        message: "Browser SDK initialized and global listeners attached.",
        mechanism: "Squawk.init",
        status: "ready",
      });
    } catch (error) {
      setInitialized(false);
      setInitError(error.message);
    }
  }

  function handleTeardown() {
    Squawk.teardown();
    setInitialized(false);
    appendLog({
      kind: "SDK",
      message: "Global error listeners removed and client reset.",
      mechanism: "Squawk.teardown",
      status: "stopped",
    });
  }

  function triggerUncaughtError() {
    window.setTimeout(() => {
      throw new Error("Demo Storefront: Checkout button handler crashed");
    }, 0);
  }

  function triggerUnhandledRejection() {
    Promise.reject(new Error("Demo Storefront: Failed to fetch cart totals (503)"));
  }

  async function triggerHandledException() {
    try {
      const order = null;
      // Intentional TypeError for demo capture
      void order.items.length;
    } catch (error) {
      await Squawk.captureException(error, {
        feature: "cart-summary",
        action: "calculate-total",
      });
    }
  }

  async function triggerMessage() {
    await Squawk.captureMessage("Demo Storefront: Payment retry triggered", {
      attempt: 2,
      gateway: "stripe-sandbox",
    });
  }

  return (
    <section className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Live Browser SDK Demo</p>
          <h1>Test on a demo project</h1>
          <p>
            Paste your public browser key (<code>sq_pub_...</code>) below to initialize{" "}
            <code>squawk-browser-sdk</code> right here on the Squawk server and fire real
            errors into {selectedProject ? <strong>{selectedProject.name}</strong> : "your project"}.
          </p>
        </div>
        <Link to="/issues" className="button button--secondary">
          Open Issues
        </Link>
      </header>

      <div className="workspace-section">
        <div className="section-heading">
          <div>
            <h2>1. Connect your browser key</h2>
            <p>
              Need a key? Generate a <code>sq_pub_</code> browser key in{" "}
              <Link to="/projects" className="text-link">Projects</Link>.
            </p>
          </div>
          <span className={`credential-state ${initialized ? "credential-state--active" : ""}`}>
            {initialized ? "SDK Active" : "Not Initialized"}
          </span>
        </div>

        <form className="inline-form" onSubmit={handleInitialize} style={{ flexWrap: "wrap" }}>
          <label>
            Public Browser Key
            <input
              type="text"
              placeholder="sq_pub_..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              required
            />
          </label>
          <label>
            Ingestion Endpoint
            <input
              type="url"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              required
            />
          </label>
          <label style={{ maxWidth: "180px" }}>
            Environment
            <input
              type="text"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
            />
          </label>
          <label style={{ maxWidth: "160px" }}>
            Release
            <input
              type="text"
              value={release}
              onChange={(e) => setRelease(e.target.value)}
            />
          </label>
          <div className="button-row">
            <button type="submit" className="button">
              {initialized ? "Re-initialize SDK" : "Initialize SDK"}
            </button>
            {initialized && (
              <button
                type="button"
                className="button button--secondary"
                onClick={handleTeardown}
              >
                Disconnect
              </button>
            )}
          </div>
        </form>
        {initError && <p className="form-error">{initError}</p>}
      </div>

      <div className="workspace-section">
        <div className="section-heading">
          <div>
            <h2>2. Trigger demo errors</h2>
            <p>
              Simulate common browser failures. Uncaught errors and rejected promises are captured
              automatically by the SDK’s global listeners.
            </p>
          </div>
        </div>

        <div className="button-row" style={{ padding: "20px 0" }}>
          <button
            type="button"
            className="button"
            disabled={!initialized}
            onClick={triggerUncaughtError}
          >
            Throw Uncaught Error
          </button>
          <button
            type="button"
            className="button"
            disabled={!initialized}
            onClick={triggerUnhandledRejection}
          >
            Trigger Unhandled Rejection
          </button>
          <button
            type="button"
            className="button button--secondary"
            disabled={!initialized}
            onClick={triggerHandledException}
          >
            Capture Handled TypeError
          </button>
          <button
            type="button"
            className="button button--secondary"
            disabled={!initialized}
            onClick={triggerMessage}
          >
            Send Diagnostic Message
          </button>
        </div>
      </div>

      <div className="workspace-section">
        <div className="section-heading">
          <div>
            <h2>3. Live delivery log</h2>
            <p>Events sent by the Browser SDK in this session.</p>
          </div>
          {logs.length > 0 && (
            <button
              type="button"
              className="button button--quiet"
              onClick={() => setLogs([])}
            >
              Clear log
            </button>
          )}
        </div>

        {logs.length === 0 ? (
          <div className="page-state">
            <strong>No events sent yet</strong>
            <p>Initialize the SDK with a valid <code>sq_pub_</code> key and click any trigger above.</p>
          </div>
        ) : (
          <div className="issue-list">
            {logs.map((entry) => (
              <div key={entry.id} className="issue-row" style={{ cursor: "default" }}>
                <span
                  className={`status-dot ${
                    entry.status === "sent" || entry.status === "ready"
                      ? "status-dot--resolved"
                      : entry.status === "stopped"
                        ? "status-dot--ignored"
                        : ""
                  }`}
                />
                <div className="issue-main">
                  <strong>
                    [{entry.kind}] {entry.message}
                  </strong>
                  <small>
                    {entry.mechanism}
                    {entry.eventId ? ` · eventId: ${entry.eventId}` : ""}
                    {entry.httpStatus ? ` · HTTP ${entry.httpStatus}` : ""}
                    {entry.reason ? ` · ${entry.reason}` : ""}
                  </small>
                </div>
                <span className="issue-count">
                  <b>{entry.status}</b>
                </span>
                <time>{formatTime(entry.timestamp)}</time>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
