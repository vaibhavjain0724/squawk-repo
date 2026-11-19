/* oxlint-disable react/set-state-in-effect -- Remote issue data is intentionally synchronized in effects. */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getIssues } from "../services/api";
import { useAuth } from "../components/AuthProvider";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { useProjects } from "../components/ProjectProvider";

const STATUSES = ["open", "resolved", "ignored"];

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
}

export default function Issues() {
  const { token } = useAuth();
  const { selectedProject } = useProjects();
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const loadIssues = useCallback(async () => {
    if (!selectedProject) return;
    setIsLoading(true);
    setError("");
    try {
      const response = await getIssues(token, selectedProject.id || selectedProject._id, { status, page });
      setData(response);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [token, selectedProject, status, page]);

  // This effect synchronizes the issue list with server data.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  function changeStatus(nextStatus) {
    setStatus(nextStatus);
    setPage(1);
  }

  return (
    <section className="page-stack">
      <header className="page-heading">
        <div>
          <h1>Issues</h1>
          <p>{selectedProject ? `Errors grouped for ${selectedProject.name}.` : "Select a project to investigate its errors."}</p>
        </div>
      </header>

      {!selectedProject && <EmptyState title="Choose a project" description="Create or select a project before viewing issues." action={<Link className="button" to="/projects">Go to projects</Link>} />}

      {selectedProject && (
        <>
          <div className="filter-bar" aria-label="Issue status">
            {STATUSES.map((nextStatus) => (
              <button
                key={nextStatus}
                type="button"
                className={`filter-tab ${status === nextStatus ? "filter-tab--active" : ""}`}
                onClick={() => changeStatus(nextStatus)}
              >
                {nextStatus}
              </button>
            ))}
          </div>

          {isLoading && <LoadingState label="Loading issues…" />}
          {!isLoading && error && <ErrorState message={error} onRetry={loadIssues} />}
          {!isLoading && !error && data?.issues.length === 0 && (
            <EmptyState title={`No ${status} issues`} description="When the SDK reports an error, Squawk will group it into an issue here." />
          )}
          {!isLoading && !error && data?.issues.length > 0 && (
            <div className="issue-list" role="list">
              {data.issues.map((issue) => (
                <Link className="issue-row" role="listitem" key={issue._id} to={`/issues/${issue._id}`}>
                  <span className={`status-dot status-dot--${issue.status}`} aria-label={issue.status} />
                  <span className="issue-main">
                    <strong>{issue.title}</strong>
                    <small>{issue.type}</small>
                  </span>
                  <span className="issue-count"><b>{issue.count}</b> events</span>
                  <time dateTime={issue.lastSeen}>{formatDate(issue.lastSeen)}</time>
                </Link>
              ))}
            </div>
          )}
          {data?.pagination?.totalPages > 1 && (
            <nav className="pagination" aria-label="Issue pages">
              <button className="button button--secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
              <span>Page {data.pagination.page} of {data.pagination.totalPages}</span>
              <button className="button button--secondary" disabled={page >= data.pagination.totalPages} onClick={() => setPage((current) => current + 1)}>Next</button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
