import { Link } from "react-router-dom";
import { useState } from "react";
import { createBrowserKey, deleteProject, revokeBrowserKey, rotateBrowserKey, rotateProjectKey } from "../services/api";
import { useAuth } from "../components/AuthProvider";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { projectId, useProjects } from "../components/ProjectProvider";

function formatDate(value) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "—";
}

function KeyReveal({ value, title, kind, onDismiss }) {
  const [copied, setCopied] = useState(false);
  const isBrowser = kind === "browser";

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return <section className={`secret-reveal ${isBrowser ? "secret-reveal--browser" : ""}`} aria-labelledby="ingest-key-title">
    <div><p className="eyebrow">{isBrowser ? "Public browser credential" : "Secret server credential"}</p><h2 id="ingest-key-title">{title}</h2><p>{isBrowser ? "This key is shown once. It may appear in a browser bundle, but it must not replace a server ingestion key." : "This key is shown once. Store it in a server-side environment variable and never in browser code."}</p></div>
    <code>{value}</code>
    <div className="button-row"><button type="button" className="button button--secondary" onClick={copyKey}>{copied ? "Copied" : "Copy key"}</button><button type="button" className="button button--quiet" onClick={onDismiss}>Dismiss</button></div>
  </section>;
}

function CredentialCard({ title, badge, description, prefix, docsTo, docsLabel, children }) {
  return <section className="credential-card">
    <div className="credential-card__heading"><div><p className="eyebrow">{badge}</p><h3>{title}</h3><p>{description}</p></div><span className={`credential-state ${prefix ? "credential-state--active" : ""}`}>{prefix ? "Active" : "Not created"}</span></div>
    <div className="credential-card__value"><span>Stored key</span><code>{prefix ? `${prefix}…` : "No key has been created"}</code></div>
    <div className="credential-card__footer"><Link className="text-link" to={docsTo}>{docsLabel}</Link><div className="button-row">{children}</div></div>
  </section>;
}

export default function Projects() {
  const { token } = useAuth();
  const { projects, selectedProject, selectedProjectId, selectProject, isLoading, error, refreshProjects, addProject } = useProjects();
  const [name, setName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [actionError, setActionError] = useState("");
  const [keyReveal, setKeyReveal] = useState(null);
  const [busyAction, setBusyAction] = useState("");

  async function handleCreate(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return setActionError("Enter a project name.");
    setIsCreating(true); setActionError("");
    try {
      const data = await addProject(trimmedName);
      setName("");
      setKeyReveal({ title: `Server key for ${data.project.name}`, value: data.ingestKey, kind: "server" });
    } catch (requestError) { setActionError(requestError.message); } finally { setIsCreating(false); }
  }

  async function runCredentialAction(action, request, reveal) {
    setActionError(""); setBusyAction(action);
    try {
      const data = await request();
      if (reveal) setKeyReveal(reveal(data));
      await refreshProjects();
    } catch (requestError) { setActionError(requestError.message); } finally { setBusyAction(""); }
  }

  async function handleDelete(project) {
    if (!window.confirm(`Delete ${project.name} and all of its issues and events? This cannot be undone.`)) return;
    setActionError("");
    try { await deleteProject(token, projectId(project)); await refreshProjects(); } catch (requestError) { setActionError(requestError.message); }
  }

  const activeId = selectedProject ? projectId(selectedProject) : "";
  const actionIsBusy = (action) => busyAction === action;
  return <section className="page-stack">
    <header className="page-heading"><div><h1>Projects</h1><p>Each project owns its own issues, events, and ingestion credentials.</p></div><Link to="/tutorials" className="button button--secondary">Integration guide</Link></header>
    {keyReveal && <KeyReveal {...keyReveal} onDismiss={() => setKeyReveal(null)} />}
    <section className="workspace-section"><div className="section-heading"><div><h2>Create a project</h2><p>Use a clear name for the application you are monitoring.</p></div></div><form className="inline-form" onSubmit={handleCreate}><label><span>Project name</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength="100" placeholder="e.g. Squawk web app" /></label><button className="button" disabled={isCreating}>{isCreating ? "Creating…" : "Create project"}</button></form>{actionError && <p className="form-error" role="alert">{actionError}</p>}</section>
    <section className="workspace-section"><div className="section-heading"><div><h2>Your projects</h2><p>Select a project to manage its credentials.</p></div></div>
      {isLoading && <LoadingState label="Loading projects…" />}
      {!isLoading && error && <ErrorState message={error} onRetry={() => refreshProjects()} />}
      {!isLoading && !error && projects.length === 0 && <EmptyState title="No projects yet" description="Create a project above to generate the first server ingestion key." />}
      {!isLoading && !error && projects.length > 0 && <div className="project-list">{projects.map((project) => {
        const id = projectId(project); const isSelected = id === selectedProjectId;
        return <article className={`project-row ${isSelected ? "project-row--selected" : ""}`} key={id}><button type="button" className="project-select" onClick={() => selectProject(id)} aria-pressed={isSelected}><span className="project-indicator" aria-hidden="true" /><span><strong>{project.name}</strong><small>Created {formatDate(project.createdAt)} · Server {project.apiKeyPrefix}… · Browser {project.browserKeyPrefix ? `${project.browserKeyPrefix}…` : "not created"}</small></span></button><div className="row-actions"><button type="button" className="button button--danger" onClick={() => handleDelete(project)}>Delete</button></div></article>;
      })}</div>}
    </section>
    {selectedProject && <section className="workspace-section credentials-section"><div className="section-heading"><div><h2>Credentials for {selectedProject.name}</h2><p>Credentials cannot be recovered after this page is dismissed.</p></div></div><div className="credential-grid">
      <CredentialCard title="Server ingestion key" badge="Secret · backend only" description="Use this key for Node.js services, workers, and APIs. Keep it out of client-side code." prefix={selectedProject.apiKeyPrefix} docsTo="/tutorials#node" docsLabel="Read the Node.js guide"><button type="button" className="button button--quiet" disabled={actionIsBusy("server")} onClick={() => { if (!window.confirm(`Rotate the server ingestion key for ${selectedProject.name}? Existing server SDKs must be updated.`)) return; runCredentialAction("server", () => rotateProjectKey(token, activeId), (data) => ({ title: `New server key for ${selectedProject.name}`, value: data.ingestKey, kind: "server" })); }}>{actionIsBusy("server") ? "Rotating…" : "Rotate key"}</button></CredentialCard>
      <CredentialCard title="Browser ingestion key" badge="Public · browser only" description="Use this key only when the browser SDK is available. It may be visible in a browser bundle." prefix={selectedProject.browserKeyPrefix} docsTo="/tutorials#browser" docsLabel="Read the browser guide">
        {!selectedProject.browserKeyPrefix && <button type="button" className="button button--secondary" disabled={actionIsBusy("browser-create")} onClick={() => runCredentialAction("browser-create", () => createBrowserKey(token, activeId), (data) => ({ title: `Browser key for ${selectedProject.name}`, value: data.browserKey, kind: "browser" }))}>{actionIsBusy("browser-create") ? "Generating…" : "Generate key"}</button>}
        {selectedProject.browserKeyPrefix && <><button type="button" className="button button--quiet" disabled={actionIsBusy("browser-rotate")} onClick={() => { if (!window.confirm(`Rotate the browser key for ${selectedProject.name}? Existing browser builds must be updated.`)) return; runCredentialAction("browser-rotate", () => rotateBrowserKey(token, activeId), (data) => ({ title: `New browser key for ${selectedProject.name}`, value: data.browserKey, kind: "browser" })); }}>{actionIsBusy("browser-rotate") ? "Rotating…" : "Rotate key"}</button><button type="button" className="button button--danger" disabled={actionIsBusy("browser-revoke")} onClick={() => { if (!window.confirm(`Revoke the browser key for ${selectedProject.name}? Browser event delivery will stop immediately.`)) return; runCredentialAction("browser-revoke", () => revokeBrowserKey(token, activeId)); }}>{actionIsBusy("browser-revoke") ? "Revoking…" : "Revoke key"}</button></>}
      </CredentialCard>
    </div></section>}
  </section>;
}
