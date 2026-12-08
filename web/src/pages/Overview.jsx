/* oxlint-disable react/set-state-in-effect -- Remote issue and analytics data are synchronized in effects. */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getIssues, getProjectAnalytics } from "../services/api";
import { useAuth } from "../components/AuthProvider";
import { TimeSeriesChart } from "../components/Charts";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { useProjects } from "../components/ProjectProvider";

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
}

export default function Overview() {
  const { token } = useAuth();
  const { selectedProject } = useProjects();
  const [data, setData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!selectedProject) return;
    const pid = selectedProject.id || selectedProject._id;
    setIsLoading(true);
    setError("");
    try {
      const [issuesRes, analyticsRes] = await Promise.all([
        getIssues(token, pid, { status: "open", limit: 5 }),
        getProjectAnalytics(token, pid, "24h").catch(() => null),
      ]);
      setData(issuesRes);
      setAnalytics(analyticsRes);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [token, selectedProject]);

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const summary = analytics?.summary || {
    totalEvents: 0,
    uniqueIssues: 0,
    serverEvents: 0,
    browserEvents: 0,
  };

  return (
    <section className="page-stack">
      <header className="page-heading">
        <div>
          <h1>{selectedProject ? selectedProject.name : "Your workspace"}</h1>
          <p>{selectedProject ? "Current project health, backed by TimescaleDB time-series metrics and MongoDB issues." : "Create a project to start receiving and grouping application errors."}</p>
        </div>
      </header>

      {!selectedProject && <EmptyState title="Start with a project" description="A project provides the ingestion key that connects your application to Squawk." action={<Link className="button" to="/projects">Create a project</Link>} />}
      {selectedProject && (
        <>
          <section className="workspace-section">
            <div className="section-heading">
              <div>
                <h2>Error volume (Last 24 hours)</h2>
                <p>Time-bucketed error events stored in TimescaleDB.</p>
              </div>
              <Link className="text-link" to="/analytics">Open full analytics →</Link>
            </div>

            <div className="detail-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))", borderTop: 0 }}>
              <div className="detail-stat">
                <span>Total events (24h)</span>
                <strong>{summary.totalEvents}</strong>
              </div>
              <div className="detail-stat">
                <span>Active issues (24h)</span>
                <strong>{summary.uniqueIssues}</strong>
              </div>
              <div className="detail-stat">
                <span>Node SDK events</span>
                <strong>{summary.serverEvents}</strong>
              </div>
              <div className="detail-stat">
                <span>Browser SDK events</span>
                <strong>{summary.browserEvents}</strong>
              </div>
            </div>

            <div style={{ padding: "18px 0 8px" }}>
              <TimeSeriesChart data={analytics?.timeseries || []} range="24h" height={190} />
            </div>
          </section>

          <section className="workspace-section">
            <div className="section-heading"><div><h2>Open issues</h2><p>The five most recently seen open issues for this project.</p></div><Link className="text-link" to="/issues">View issue inbox →</Link></div>
            {isLoading && <LoadingState label="Loading open issues…" />}
            {!isLoading && error && <ErrorState message={error} onRetry={loadOverview} />}
            {!isLoading && !error && data?.issues.length === 0 && <EmptyState title="No open issues" description="When the SDK sends an error, Squawk will group it here." />}
            {!isLoading && !error && data?.issues.length > 0 && <div className="issue-list">{data.issues.map((issue) => <Link className="issue-row" key={issue._id} to={`/issues/${issue._id}`}><span className={`status-dot status-dot--${issue.status}`} /><span className="issue-main"><strong>{issue.title}</strong><small>{issue.type}</small></span><span className="issue-count"><b>{issue.count}</b> events</span><time>{formatDate(issue.lastSeen)}</time></Link>)}</div>}
          </section>
        </>
      )}
    </section>
  );
}
