import { Link } from "react-router-dom";
// import "./Overview.css";

function Metric({ label, value, detail, tone = "neutral" }) {
  return (
    <div className={`metric metric--${tone}`}>
      <p>{label}</p>
      <strong>{value}</strong>
      <span>{detail}</span>
    </div>
  );
}

function Overview() {
  return (
    <section className="health-overview">
      <header className="health-heading">
        <div>
          <p className="section-label">System status</p>
          <h1>Production health</h1>
          <p className="heading-copy">
            A clear view of errors reported across your applications.
          </p>
        </div>

        <button type="button" className="range-control">
          Last 14 days <span aria-hidden="true">⌄</span>
        </button>
      </header>

      <section className="health-summary" aria-label="Issue summary">
        <Metric
          label="Events received"
          value="0"
          detail="No events in this period"
        />
        <Metric
          label="Open issues"
          value="0"
          detail="Nothing requires attention"
          tone="open"
        />
        <Metric
          label="New issues"
          value="0"
          detail="No new regressions"
        />
      </section>

      <section className="activity-section" aria-labelledby="activity-heading">
        <div className="section-bar">
          <div>
            <p className="section-label">Event volume</p>
            <h2 id="activity-heading">Error activity</h2>
          </div>
          <span className="activity-status">
            <i /> No events recorded
          </span>
        </div>

        <div className="activity-empty">
          <div className="activity-axis" aria-hidden="true">
            <span>0</span>
            <span>0</span>
            <span>0</span>
            <span>0</span>
          </div>

          <div className="activity-message">
            <strong>Waiting for the first event.</strong>
            <p>
              Create a project, add the SDK, and Squawk will start grouping
              application errors here.
            </p>
            <Link to="/projects">Create a project →</Link>
          </div>
        </div>
      </section>

      <section className="issues-section" aria-labelledby="issues-heading">
        <div className="section-bar">
          <div>
            <p className="section-label">Ranked by occurrence</p>
            <h2 id="issues-heading">Frequent issues</h2>
          </div>
          <Link to="/issues" className="text-link">
            Open issue inbox →
          </Link>
        </div>

        <div className="issue-table" role="table" aria-label="Frequent issues">
          <div className="issue-table-head" role="row">
            <span role="columnheader">Issue</span>
            <span role="columnheader">Project</span>
            <span role="columnheader">Events</span>
            <span role="columnheader">Last seen</span>
          </div>

          <div className="issue-table-empty" role="row">
            <div role="cell">
              <span className="empty-state-marker">—</span>
              <div>
                <strong>No issues yet</strong>
                <p>Your issue inbox will populate after the first event arrives.</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </section>
  );
}

export default Overview;