/* oxlint-disable react/set-state-in-effect -- Remote issue data is intentionally synchronized in effects. */
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getIssue, updateIssueStatus } from "../services/api";
import { useAuth } from "../components/AuthProvider";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { useProjects } from "../components/ProjectProvider";

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
}

export default function IssueDetail() {
  const { issueId } = useParams();
  const { token } = useAuth();
  const { selectedProject } = useProjects();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const loadIssue = useCallback(async () => {
    if (!selectedProject) return;
    setIsLoading(true);
    setError("");
    try {
      const response = await getIssue(token, selectedProject.id || selectedProject._id, issueId);
      setData(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [token, selectedProject, issueId]);

  // This effect synchronizes the detail view with its server resource.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    loadIssue();
  }, [loadIssue]);

  async function changeStatus(status) {
    if (!data?.issue || !selectedProject) return;
    setIsUpdating(true);
    setError("");
    try {
      const response = await updateIssueStatus(token, selectedProject.id || selectedProject._id, issueId, status);
      setData((current) => ({ ...current, issue: response.issue }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsUpdating(false);
    }
  }

  if (!selectedProject) {
    return <EmptyState title="Choose a project" description="Issue details are scoped to the active project." action={<Link className="button" to="/projects">Go to projects</Link>} />;
  }

  if (isLoading) return <LoadingState label="Loading issue details…" />;
  if (error && !data) return <ErrorState message={error} onRetry={loadIssue} />;
  if (!data?.issue) return null;

  const { issue, events } = data;
  return (
    <section className="page-stack">
      <Link to="/issues" className="back-link">← All issues</Link>
      <header className="issue-detail-heading">
        <div>
          <span className={`status-badge status-badge--${issue.status}`}>{issue.status}</span>
          <h1>{issue.title}</h1>
          <p>{issue.type} · First seen {formatDate(issue.firstSeen)} · Last seen {formatDate(issue.lastSeen)}</p>
        </div>
        <div className="status-actions" aria-label="Change issue status">
          {issue.status !== "open" && <button className="button button--secondary" disabled={isUpdating} onClick={() => changeStatus("open")}>Reopen</button>}
          {issue.status !== "resolved" && <button className="button button--secondary" disabled={isUpdating} onClick={() => changeStatus("resolved")}>Resolve</button>}
          {issue.status !== "ignored" && <button className="button button--secondary" disabled={isUpdating} onClick={() => changeStatus("ignored")}>Ignore</button>}
        </div>
      </header>

      {error && <ErrorState message={error} onRetry={loadIssue} />}

      <section className="detail-grid">
        <article className="detail-stat"><span>Occurrences</span><strong>{issue.count}</strong></article>
        <article className="detail-stat"><span>Fingerprint</span><code>{issue.fingerprint}</code></article>
      </section>

      <section className="workspace-section">
        <div className="section-heading"><div><h2>Recent events</h2><p>The backend returns up to 20 recent event samples for this issue.</p></div></div>
        {events.length === 0 && <EmptyState title="No event samples" description="This issue has no stored event samples yet." />}
        {events.map((event) => (
          <article className="event-card" key={event._id}>
            <div className="event-meta"><span>{event.environment}</span><time dateTime={event.receivedAt}>{formatDate(event.receivedAt)}</time></div>
            <p>{event.message}</p>
            {event.url && <a href={event.url} target="_blank" rel="noreferrer">{event.url}</a>}
            {event.stack && <pre><code>{event.stack}</code></pre>}
          </article>
        ))}
      </section>
    </section>
  );
}
