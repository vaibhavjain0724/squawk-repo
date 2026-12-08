/* oxlint-disable react/set-state-in-effect -- Analytics are loaded in effects when project or range changes. */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getProjectAnalytics } from "../services/api";
import { useAuth } from "../components/AuthProvider";
import {
  DonutChart,
  HorizontalBarChart,
  StackedSdkBarChart,
  TimeSeriesChart,
} from "../components/Charts";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { useProjects } from "../components/ProjectProvider";

const RANGES = [
  { id: "24h", label: "24 Hours" },
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
];

export default function Analytics() {
  const { token } = useAuth();
  const { selectedProject } = useProjects();
  const [range, setRange] = useState("24h");
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const loadAnalytics = useCallback(async () => {
    if (!selectedProject) return;
    const pid = selectedProject.id || selectedProject._id;
    setIsLoading(true);
    setError("");
    try {
      setAnalytics(await getProjectAnalytics(token, pid, range));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [token, selectedProject, range]);

  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <section className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">TimescaleDB Time-Series</p>
          <h1>Analytics</h1>
          <p>
            Error trends, SDK source splits, and environment distributions for{" "}
            {selectedProject ? <strong>{selectedProject.name}</strong> : "your project"}.
          </p>
        </div>

        <div className="button-row">
          {RANGES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`button ${range === item.id ? "" : "button--secondary"}`}
              onClick={() => setRange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {!selectedProject && (
        <EmptyState
          title="Select a project"
          description="Choose a project from the sidebar or create one to inspect its TimescaleDB analytics."
          action={<Link className="button" to="/projects">Manage projects</Link>}
        />
      )}

      {selectedProject && isLoading && <LoadingState label="Querying TimescaleDB…" />}
      {selectedProject && !isLoading && error && <ErrorState message={error} onRetry={loadAnalytics} />}

      {selectedProject && !isLoading && !error && analytics && (
        <>
          <div className="detail-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
            <div className="detail-stat">
              <span>Total events ({analytics.range})</span>
              <strong>{analytics.summary.totalEvents}</strong>
            </div>
            <div className="detail-stat">
              <span>Unique issues</span>
              <strong>{analytics.summary.uniqueIssues}</strong>
            </div>
            <div className="detail-stat">
              <span>Server SDK events</span>
              <strong>{analytics.summary.serverEvents}</strong>
            </div>
            <div className="detail-stat">
              <span>Browser SDK events</span>
              <strong>{analytics.summary.browserEvents}</strong>
            </div>
          </div>

          <section className="workspace-section">
            <div className="section-heading">
              <div>
                <h2>Total Error Volume Over Time</h2>
                <p>Area trend bucketed by TimescaleDB <code>time_bucket</code>.</p>
              </div>
            </div>
            <div style={{ padding: "18px 0" }}>
              <TimeSeriesChart data={analytics.timeseries} range={analytics.range} height={230} />
            </div>
          </section>

          <section className="workspace-section">
            <div className="section-heading">
              <div>
                <h2>Server vs Browser SDK Volume</h2>
                <p>Stacked ingestion volume comparing Node.js and Browser SDKs over time.</p>
              </div>
            </div>
            <div style={{ padding: "18px 0" }}>
              <StackedSdkBarChart data={analytics.timeseries} range={analytics.range} height={230} />
            </div>
          </section>

          <div className="credential-grid" style={{ padding: 0 }}>
            <section className="credential-card">
              <div className="credential-card__heading">
                <div>
                  <h3>Top Error Types</h3>
                  <p>Most frequent exception names and message types.</p>
                </div>
              </div>
              <HorizontalBarChart
                items={analytics.byType}
                color="#df714b"
                emptyText="No error types recorded in this range."
              />
            </section>

            <section className="credential-card">
              <div className="credential-card__heading">
                <div>
                  <h3>Events by Environment</h3>
                  <p>Distribution across production, staging, and local environments.</p>
                </div>
              </div>
              <HorizontalBarChart
                items={analytics.byEnvironment}
                color="#7aa2f7"
                emptyText="No environment data recorded in this range."
              />
            </section>
          </div>

          <section className="workspace-section">
            <div className="section-heading">
              <div>
                <h3>SDK Source Share</h3>
                <p>Proportional split between server and browser ingestion credentials.</p>
              </div>
            </div>
            <div style={{ padding: "18px 0" }}>
              <DonutChart items={analytics.byCredentialType} />
            </div>
          </section>
        </>
      )}
    </section>
  );
}
