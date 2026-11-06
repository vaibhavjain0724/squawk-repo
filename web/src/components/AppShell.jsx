import { NavLink, Outlet } from "react-router-dom";
import "./AppShell.css";
// AppShell.jsx
import "../styles/Dashboard.css";
function SquawkMark() {
  return (
    <svg
      className="dashboard-mark"
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M7 16h18" />
      <path d="M16 7v18" />
      <path d="M10.3 10.3l11.4 11.4" />
      <path d="M21.7 10.3L10.3 21.7" />
    </svg>
  );
}

function AppShell() {
  return (
    <div className="console-shell">
      <aside className="console-sidebar">
        <NavLink to="/dashboard" className="console-brand">
          <SquawkMark />
          <span>squawk</span>
        </NavLink>

        <div className="workspace-label">
          <span>Workspace</span>
          <strong>Personal</strong>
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
        </nav>

        <div className="console-sidebar-footer">
          <button type="button" className="settings-link">
            <span className="settings-dot" />
            Workspace settings
          </button>

          <button type="button" className="account-button">
            <span className="account-initials">VJ</span>
            <span>
              <strong>Vaibhav Jain</strong>
              <small>Account menu</small>
            </span>
            <b aria-hidden="true">⌄</b>
          </button>
        </div>
      </aside>

      <div className="console-content">
        <header className="console-topbar">
          <p>
            <span>Squawk</span>
            <b>/</b>
            Overview
          </p>

          <button type="button" className="topbar-action">
            All projects <span aria-hidden="true">⌄</span>
          </button>
        </header>

        <main className="console-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default AppShell;