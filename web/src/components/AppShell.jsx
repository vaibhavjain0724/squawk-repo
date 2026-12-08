import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import "../styles/Dashboard.css";
import BrandMark from "./BrandMark";
import { useAuth } from "./AuthProvider";
import { projectId, useProjects } from "./ProjectProvider";

function AppShell() {
  const { user, logout } = useAuth();
  const { projects, selectedProjectId, selectProject } = useProjects();
  const navigate = useNavigate();
  const location = useLocation();
  const pageName = location.pathname.startsWith("/issues")
    ? "Issues"
    : location.pathname.startsWith("/projects")
      ? "Projects"
      : location.pathname.startsWith("/tutorials")
        ? "Developer docs"
        : location.pathname.startsWith("/demo")
          ? "Demo playground"
          : location.pathname.startsWith("/analytics")
            ? "Analytics"
            : location.pathname.startsWith("/developer")
              ? "Developer"
              : "Overview";
  const initials = (user?.email || "U").slice(0, 2).toUpperCase();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="console-shell">
      <aside className="console-sidebar">
        <NavLink to="/dashboard" className="console-brand">
          <BrandMark className="dashboard-mark" />
          <span>squawk</span>
        </NavLink>

        <div className="workspace-label">
          <span>Workspace</span>
          <strong>{user?.email || "Your workspace"}</strong>
        </div>

        <nav className="console-nav" aria-label="Main navigation">
          <NavLink to="/dashboard" end>
            <span>01</span> Overview
          </NavLink>
          <NavLink to="/issues">
            <span>02</span> Issues
          </NavLink>
          <NavLink to="/projects">
            <span>03</span> Projects
          </NavLink>
          <NavLink to="/tutorials">
            <span>04</span> Developer docs
          </NavLink>
          <NavLink to="/demo">
            <span>05</span> Demo playground
          </NavLink>
          <NavLink to="/analytics">
            <span>06</span> Analytics
          </NavLink>
          <NavLink to="/developer">
            <span>07</span> Developer
          </NavLink>
        </nav>

        <div className="console-sidebar-footer">
          <label className="sidebar-project-picker">
            <span>Active project</span>
            <select
              value={selectedProjectId}
              onChange={(event) => selectProject(event.target.value)}
              aria-label="Active project"
            >
              <option value="">No project selected</option>
              {projects.map((project) => (
                <option key={projectId(project)} value={projectId(project)}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <div className="account-row">
            <span className="account-initials">{initials}</span>
            <span>
              <strong>{user?.email || "Signed in"}</strong>
              <small>Authenticated account</small>
            </span>
            <button type="button" className="quiet-button" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </div>
      </aside>

      <div className="console-content">
        <header className="console-topbar">
          <p>
            <span>Squawk</span>
            <b>/</b>
            {pageName}
          </p>
          <NavLink to="/projects" className="topbar-action">Manage projects</NavLink>
        </header>

        <main className="console-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppShell;
