/* oxlint-disable react/set-state-in-effect -- Admin overview is fetched on mount when authorized. */
import { useCallback, useEffect, useState } from "react";
import { getDeveloperOverview } from "../services/api";
import { useAuth } from "../components/AuthProvider";
import { ErrorState, LoadingState } from "../components/PageState";

function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "—";
}

export default function DeveloperDashboard() {
  const { token, user } = useAuth();
  const [developerKey, setDeveloperKey] = useState("");
  const [submittedKey, setSubmittedKey] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isAdmin = user?.role === "admin";

  const loadDeveloperData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    setError("");
    setErrorCode("");
    try {
      setData(await getDeveloperOverview(token, submittedKey));
    } catch (requestError) {
      setError(requestError.message);
      setErrorCode(requestError.code || "");
      setData(null);
    } finally {
      setIsLoading(false);
    }
  }, [token, isAdmin, submittedKey]);

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    loadDeveloperData();
  }, [loadDeveloperData]);

  function handleUnlock(event) {
    event.preventDefault();
    setSubmittedKey(developerKey.trim());
  }

  if (!isAdmin) {
    return (
      <section className="page-stack">
        <header className="page-heading">
          <div>
            <p className="eyebrow">Restricted Area</p>
            <h1>Developer Dashboard</h1>
            <p>Platform-wide users and active ingestion keys.</p>
          </div>
        </header>
        <div className="docs-callout">
          <strong>Access denied — Admin role required.</strong>
          <p>
            Your account (<code>{user?.email}</code>) has role <code>{user?.role || "user"}</code>.
            Only accounts with <code>admin</code> privileges can view platform-wide users and active keys.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">Platform Administration</p>
          <h1>Developer Dashboard</h1>
          <p>All registered users and active ingestion key prefixes across Squawk.</p>
        </div>
      </header>

      {errorCode === "DEVELOPER_KEY_REQUIRED" && (
        <section className="workspace-section">
          <div className="section-heading">
            <div>
              <h2>Security Verification</h2>
              <p>Enter the server <code>DEVELOPER_ACCESS_CODE</code> to unlock platform keys and users.</p>
            </div>
          </div>
          <form className="inline-form" onSubmit={handleUnlock}>
            <label>
              Developer Access Code
              <input
                type="password"
                placeholder="Enter access code"
                value={developerKey}
                onChange={(e) => setDeveloperKey(e.target.value)}
                required
              />
            </label>
            <button type="submit" className="button">Unlock</button>
          </form>
          {error && <p className="form-error">{error}</p>}
        </section>
      )}

      {isLoading && <LoadingState label="Loading developer overview…" />}
      {!isLoading && error && errorCode !== "DEVELOPER_KEY_REQUIRED" && (
        <ErrorState message={error} onRetry={loadDeveloperData} />
      )}

      {!isLoading && !error && data && (
        <>
          <div className="detail-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            <div className="detail-stat">
              <span>Registered users</span>
              <strong>{data.stats.totalUsers}</strong>
            </div>
            <div className="detail-stat">
              <span>Total projects</span>
              <strong>{data.stats.totalProjects}</strong>
            </div>
            <div className="detail-stat">
              <span>Active server keys</span>
              <strong>{data.stats.activeServerKeys}</strong>
            </div>
            <div className="detail-stat">
              <span>Active browser keys</span>
              <strong>{data.stats.activeBrowserKeys}</strong>
            </div>
          </div>

          <section className="workspace-section">
            <div className="section-heading">
              <div>
                <h2>Active Ingestion Keys</h2>
                <p>Server and browser key prefixes across all projects (raw keys are never stored).</p>
              </div>
            </div>
            <div className="issue-list">
              {data.keys.map((keyItem) => (
                <div key={keyItem.id} className="issue-row" style={{ cursor: "default" }}>
                  <span className={`status-dot ${keyItem.status === "active" ? "status-dot--resolved" : "status-dot--ignored"}`} />
                  <div className="issue-main">
                    <strong>{keyItem.projectName}</strong>
                    <small>
                      Owner: {keyItem.ownerEmail} · Server: <code>{keyItem.serverKeyPrefix}…</code>
                      {keyItem.browserKeyPrefix ? ` · Browser: ${keyItem.browserKeyPrefix}…` : " · No browser key"}
                    </small>
                  </div>
                  <span className="issue-count"><b>{keyItem.status}</b></span>
                  <time>{formatDate(keyItem.createdAt)}</time>
                </div>
              ))}
            </div>
          </section>

          <section className="workspace-section">
            <div className="section-heading">
              <div>
                <h2>Registered Users</h2>
                <p>All accounts with access to this Squawk instance.</p>
              </div>
            </div>
            <div className="issue-list">
              {data.users.map((u) => (
                <div key={u.id} className="issue-row" style={{ cursor: "default" }}>
                  <span className={`status-dot ${u.role === "admin" ? "" : "status-dot--resolved"}`} />
                  <div className="issue-main">
                    <strong>{u.email}</strong>
                    <small>Role: {u.role} · Projects: {u.projectCount}</small>
                  </div>
                  <span className="issue-count"><b>{u.role}</b></span>
                  <time>{formatDate(u.createdAt)}</time>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
