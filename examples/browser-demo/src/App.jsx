import { useEffect, useRef, useState } from "react";
import { createSdkBridge, resolveBrowserSdk, summarizeResult } from "./sdkBridge";

const defaultEndpoint = import.meta.env.VITE_SQUAWK_ENDPOINT || "http://localhost:2005/api/v1/ingest";

function now() {
  return new Date().toISOString();
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(value));
}

function makeLogEntry(action, result = {}) {
  return {
    id: crypto.randomUUID(),
    action,
    timestamp: now(),
    delivery: result.delivery || "pending",
    eventId: result.eventId || null,
    httpStatus: result.httpStatus || null,
    message: result.message || null,
  };
}

function ResultBadge({ delivery }) {
  return <span className={`result-badge result-badge--${delivery}`}>{delivery}</span>;
}

export default function App() {
  const bridgeRef = useRef(null);
  const [config, setConfig] = useState({
    apiKey: "",
    endpoint: defaultEndpoint,
    environment: "browser-integration-test",
    release: "",
  });
  const [initialized, setInitialized] = useState(false);
  const [initializationError, setInitializationError] = useState("");
  const [activity, setActivity] = useState([]);

  function addActivity(entry) {
    setActivity((entries) => [entry, ...entries].slice(0, 30));
  }

  function updateActivity(id, patch) {
    setActivity((entries) => entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));
  }

  function updateConfig(event) {
    const { name, value } = event.target;
    setConfig((current) => ({ ...current, [name]: value }));
  }

  function initializeSdk(event) {
    event.preventDefault();
    setInitializationError("");

    try {
      if (!config.apiKey.trim()) throw new Error("Enter an ingestion key before initializing the SDK.");
      const bridge = createSdkBridge(resolveBrowserSdk());
      bridge.init({
        apiKey: config.apiKey.trim(),
        endpoint: config.endpoint.trim(),
        environment: config.environment.trim(),
        release: config.release.trim() || null,
      });
      bridgeRef.current = bridge;
      setInitialized(true);
      addActivity(makeLogEntry("SDK initialized", { delivery: "configured", message: "SDK accepted the runtime configuration." }));
    } catch (error) {
      bridgeRef.current = null;
      setInitialized(false);
      setInitializationError(error.message);
    }
  }

  async function deliver(action, callback) {
    if (!bridgeRef.current) {
      addActivity(makeLogEntry(action, { delivery: "failed", message: "Initialize the browser SDK first." }));
      return;
    }

    const entry = makeLogEntry(action);
    addActivity(entry);

    try {
      const result = await callback(bridgeRef.current);
      updateActivity(entry.id, summarizeResult(result));
    } catch (error) {
      updateActivity(entry.id, { delivery: "failed", message: error.message });
    }
  }

  useEffect(() => {
    function handleBrowserError(event) {
      const error = event.error instanceof Error ? event.error : new Error(event.message || "Uncaught browser error");
      deliver("Uncaught JavaScript error", (bridge) => bridge.captureException(error, { source: "window.error", url: window.location.href }));
    }

    function handleUnhandledRejection(event) {
      const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason || "Unhandled promise rejection"));
      deliver("Unhandled Promise rejection", (bridge) => bridge.captureException(reason, { source: "window.unhandledrejection", url: window.location.href }));
    }

    window.addEventListener("error", handleBrowserError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);
    return () => {
      window.removeEventListener("error", handleBrowserError);
      window.removeEventListener("unhandledrejection", handleUnhandledRejection);
    };
  }, []);

  function triggerUncaughtError() {
    addActivity(makeLogEntry("Triggered uncaught JavaScript error", { delivery: "triggered", message: "The window error handler will attempt delivery." }));
    window.setTimeout(() => {
      throw new Error("Browser demo uncaught exception");
    }, 0);
  }

  function triggerUnhandledRejection() {
    addActivity(makeLogEntry("Triggered unhandled Promise rejection", { delivery: "triggered", message: "The unhandledrejection handler will attempt delivery." }));
    Promise.reject(new Error("Browser demo unhandled rejection"));
  }

  return (
    <main className="demo-shell">
      <aside className="demo-rail">
        <a className="demo-brand" href="#top"><span className="brand-mark">+</span><span>Squawk</span></a>
        <div className="rail-copy"><strong>Browser SDK</strong><span>Integration lab</span></div>
        <p>This local log is not the Squawk dashboard. Delivery only means the SDK reported a result.</p>
      </aside>

      <section className="demo-content" id="top">
        <header className="demo-heading">
          <div><h1>Browser integration lab</h1><p>Configure a browser SDK, generate controlled failures, and inspect delivery responses.</p></div>
          <span className={`sdk-status ${initialized ? "sdk-status--ready" : ""}`}>{initialized ? "SDK initialized" : "SDK not initialized"}</span>
        </header>

        <section className="demo-section">
          <div className="section-heading"><div><h2>Runtime configuration</h2><p>Credentials stay in this page session only and are never written to source files.</p></div></div>
          <form className="config-grid" onSubmit={initializeSdk}>
            <label><span>Ingestion key</span><input name="apiKey" type="password" autoComplete="off" value={config.apiKey} onChange={updateConfig} placeholder="sq_…" /></label>
            <label><span>Ingestion endpoint</span><input name="endpoint" type="url" value={config.endpoint} onChange={updateConfig} /></label>
            <label><span>Environment</span><input name="environment" value={config.environment} onChange={updateConfig} /></label>
            <label><span>Release <em>optional</em></span><input name="release" value={config.release} onChange={updateConfig} placeholder="web-demo@0.1.0" /></label>
            <button className="button" type="submit">Initialize SDK</button>
          </form>
          {initializationError && <p className="form-error" role="alert">{initializationError}</p>}
          <p className="sdk-contract">Expected integration contract: a loaded browser bundle exposes <code>window.Squawk</code> with <code>init</code>, capture, user, and context methods.</p>
        </section>

        <section className="demo-section">
          <div className="section-heading"><div><h2>Error controls</h2><p>Each control exercises a different browser failure path.</p></div></div>
          <div className="control-grid">
            <button className="control-button" onClick={() => deliver("Manual exception", (bridge) => bridge.captureException(new Error("Browser demo manual exception"), { source: "manual" }))}><strong>Send exception</strong><span>captureException()</span></button>
            <button className="control-button" onClick={() => deliver("Custom message", (bridge) => bridge.captureMessage("Browser demo custom message", { source: "manual" }))}><strong>Send message</strong><span>captureMessage()</span></button>
            <button className="control-button" onClick={triggerUncaughtError}><strong>Throw uncaught error</strong><span>window.error handler</span></button>
            <button className="control-button" onClick={triggerUnhandledRejection}><strong>Reject Promise</strong><span>unhandledrejection handler</span></button>
            <button className="control-button" onClick={() => { const error = new Error("Browser demo grouping check"); deliver("Grouping check · first", (bridge) => bridge.captureException(error, { source: "grouping" })); deliver("Grouping check · second", (bridge) => bridge.captureException(error, { source: "grouping" })); }}><strong>Send same error twice</strong><span>Issue grouping check</span></button>
            <button className="control-button" onClick={() => { deliver("Separation check · A", (bridge) => bridge.captureException(new TypeError("Browser demo type error"), { source: "separation" })); deliver("Separation check · B", (bridge) => bridge.captureException(new RangeError("Browser demo range error"), { source: "separation" })); }}><strong>Send two different errors</strong><span>Issue separation check</span></button>
          </div>
        </section>

        <section className="demo-section activity-section">
          <div className="section-heading"><div><h2>Local activity</h2><p>Delivery responses from this browser only. Verify stored events in the Squawk dashboard.</p></div><button className="text-button" onClick={() => setActivity([])}>Clear log</button></div>
          {activity.length === 0 ? <div className="activity-empty"><strong>No local activity</strong><p>Initialize the SDK, then trigger an action to record delivery information here.</p></div> : <div className="activity-list">{activity.map((entry) => <article className="activity-row" key={entry.id}><div><strong>{entry.action}</strong><span>{formatTime(entry.timestamp)}</span></div><ResultBadge delivery={entry.delivery} /><dl><div><dt>Event ID</dt><dd>{entry.eventId || "—"}</dd></div><div><dt>HTTP</dt><dd>{entry.httpStatus || "—"}</dd></div><div><dt>Message</dt><dd>{entry.message || "—"}</dd></div></dl></article>)}</div>}
        </section>
      </section>
    </main>
  );
}
