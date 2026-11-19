import { useState } from "react";
import { deleteProject, rotateProjectKey } from "../services/api";
import { useAuth } from "../components/AuthProvider";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { projectId, useProjects } from "../components/ProjectProvider";

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "—";
}

function KeyReveal({ value, title, onDismiss }) {
  const [copied, setCopied] = useState(false);

  async function copyKey() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
  }

  return (
    <section className="secret-reveal" aria-labelledby="ingest-key-title">
      <div>
        <h2 id="ingest-key-title">{title}</h2>
        <p>This ingestion key is shown once. Store it in a server-side environment variable, never in browser code.</p>
      </div>
      <code>{value}</code>
      <div className="button-row">
        <button type="button" className="button button--secondary" onClick={copyKey}>{copied ? "Copied" : "Copy key"}</button>
        <button type="button" className="button button--quiet" onClick={onDismiss}>Dismiss</button>
      </div>
    </section>
  );
}

export default function Projects() {
  const { token } = useAuth();
  const { projects, selectedProjectId, selectProject, isLoading, error, refreshProjects, addProject } = useProjects();
  const [name, setName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [actionError, setActionError] = useState("");
  const [keyReveal, setKeyReveal] = useState(null);

  async function handleCreate(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return setActionError("Enter a project name.");

    setIsCreating(true);
    setActionError("");
    try {
      const data = await addProject(trimmedName);
      setName("");
      setKeyReveal({ title: `Ingestion key for ${data.project.name}`, value: data.ingestKey });
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setIsCreating(false);
    }
  }

  async function handleRotate(project) {
    if (!window.confirm(`Rotate the ingestion key for ${project.name}? Existing SDKs will stop reporting until updated.`)) return;
    setActionError("");
    try {
      const data = await rotateProjectKey(token, projectId(project));
      setKeyReveal({ title: `New ingestion key for ${project.name}`, value: data.ingestKey });
      await refreshProjects();
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  async function handleDelete(project) {
    if (!window.confirm(`Delete ${project.name} and all of its issues and events? This cannot be undone.`)) return;
    setActionError("");
    try {
      await deleteProject(token, projectId(project));
      await refreshProjects();
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  return (
    <section className="page-stack">
      <header className="page-heading">
        <div>
          <h1>Projects</h1>
          <p>Each project owns its own ingestion key, issues, and events.</p>
        </div>
      </header>

      {keyReveal && <KeyReveal {...keyReveal} onDismiss={() => setKeyReveal(null)} />}

      <section className="workspace-section">
        <div className="section-heading">
          <div>
            <h2>Create a project</h2>
            <p>Use a clear name for the application you are monitoring.</p>
          </div>
        </div>
        <form className="inline-form" onSubmit={handleCreate}>
          <label>
            <span>Project name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength="100" placeholder="e.g. Squawk web app" />
          </label>
          <button className="button" disabled={isCreating}>{isCreating ? "Creating…" : "Create project"}</button>
        </form>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
      </section>

      <section className="workspace-section">
        <div className="section-heading">
          <div>
            <h2>Your projects</h2>
            <p>Select the project whose issues you want to investigate.</p>
          </div>
        </div>

        {isLoading && <LoadingState label="Loading projects…" />}
        {!isLoading && error && <ErrorState message={error} onRetry={() => refreshProjects()} />}
        {!isLoading && !error && projects.length === 0 && (
          <EmptyState title="No projects yet" description="Create a project above to generate the first ingestion key." />
        )}
        {!isLoading && !error && projects.length > 0 && (
          <div className="project-list">
            {projects.map((project) => {
              const id = projectId(project);
              const isSelected = id === selectedProjectId;
              return (
                <article className={`project-row ${isSelected ? "project-row--selected" : ""}`} key={id}>
                  <button type="button" className="project-select" onClick={() => selectProject(id)} aria-pressed={isSelected}>
                    <span className="project-indicator" aria-hidden="true" />
                    <span>
                      <strong>{project.name}</strong>
                      <small>Created {formatDate(project.createdAt)} · Key prefix {project.apiKeyPrefix}</small>
                    </span>
                  </button>
                  <div className="row-actions">
                    <button type="button" className="button button--quiet" onClick={() => handleRotate(project)}>Rotate key</button>
                    <button type="button" className="button button--danger" onClick={() => handleDelete(project)}>Delete</button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
