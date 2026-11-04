import { useState } from "react";
import { Link } from "react-router-dom";
import { signupUser } from "../services/api";
import "./Login.css";

function SquawkMark() {
  return (
    <svg className="squawk-mark" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M7 16h18" />
      <path d="M16 7v18" />
      <path d="M10.3 10.3l11.4 11.4" />
      <path d="M21.7 10.3L10.3 21.7" />
    </svg>
  );
}

function Signup() {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((currentValues) => ({
      ...currentValues,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!formData.email.trim() || !formData.password || !formData.confirmPassword) {
      setError("Complete all fields to create your account.");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await signupUser({
        email: formData.email,
        password: formData.password,
      });

      setSuccess(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <aside className="login-aside" aria-label="About Squawk">
        <Link to="/" className="login-brand" aria-label="Squawk home">
          <SquawkMark />
          <span>Squawk</span>
        </Link>

        <div className="aside-copy">
          <p className="eyebrow">Error intelligence</p>
          <h1>
            Start with
            <br />
            the signal.
          </h1>
          <p>
            Build a clearer view of the failures your team needs to resolve.
          </p>
        </div>

        <div className="aside-footer">
          <span>Built for teams who ship</span>
          <span aria-hidden="true">01 / 01</span>
        </div>
      </aside>

      <section className="login-panel" aria-labelledby="signup-title">
        <div className="login-content">
          <Link to="/" className="mobile-brand" aria-label="Squawk home">
            <SquawkMark />
            <span>Squawk</span>
          </Link>

          <div className="login-intro">
            <p className="eyebrow">Create account</p>
            <h2 id="signup-title">Set up your workspace</h2>
            <p>Use your work email to get started with Squawk.</p>
          </div>

          {success ? (
            <div className="signup-success" role="status">
              <p className="eyebrow">Account created</p>
              <h3>You’re ready to go.</h3>
              <p>Sign in with your new credentials to enter Squawk.</p>
              <Link to="/login" className="login-button">
                Go to sign in <span aria-hidden="true">→</span>
              </Link>
            </div>
          ) : (
            <form className="login-form" onSubmit={handleSubmit} noValidate>
              <div className="form-field">
                <label htmlFor="email">Work email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@company.com"
                  value={formData.email}
                  onChange={handleChange}
                  autoComplete="email"
                  autoFocus
                />
              </div>

              <div className="form-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="At least 8 characters"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
              </div>

              <div className="form-field">
                <label htmlFor="confirmPassword">Confirm password</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  placeholder="Enter your password again"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                />
              </div>

              {error && (
                <div className="login-error" role="alert">
                  <span aria-hidden="true">!</span>
                  <p>{error}</p>
                </div>
              )}

              <button type="submit" className="login-button" disabled={loading}>
                {loading ? "Creating account…" : "Create account"}
                {!loading && <span aria-hidden="true">→</span>}
              </button>
            </form>
          )}

          {!success && (
            <p className="signup-prompt">
              Already have an account? <Link to="/login">Sign in</Link>
            </p>
          )}
        </div>

        <p className="login-panel-footer">
          Protected by session-based authentication
        </p>
      </section>
    </main>
  );
}

export default Signup;