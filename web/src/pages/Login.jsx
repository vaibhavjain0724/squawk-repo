import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser } from "../services/api";
import "./Login.css";

function SquawkMark() {
  return (
    <svg
      className="squawk-mark"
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

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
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

    if (!formData.email.trim() || !formData.password) {
      setError("Enter your email address and password to continue.");
      return;
    }

    try {
      setLoading(true);

      const data = await loginUser(formData);

      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("user", JSON.stringify(data.user));

      navigate("/dashboard");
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
            See the signal.
            <br />
            Ignore the noise.
          </h1>
          <p>
            A focused workspace for finding, understanding, and resolving the
            failures that matter.
          </p>
        </div>

        <div className="aside-footer">
          <span>Built for teams who ship</span>
          <span aria-hidden="true">01 / 01</span>
        </div>
      </aside>

      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-content">
          <Link to="/" className="mobile-brand" aria-label="Squawk home">
            <SquawkMark />
            <span>Squawk</span>
          </Link>

          <div className="login-intro">
            <p className="eyebrow">Account access</p>
            <h2 id="login-title">Welcome back</h2>
            <p>Sign in to continue to your workspace.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@company.com"
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
                autoFocus
                aria-describedby={error ? "login-error" : undefined}
              />
            </div>

            <div className="form-field">
              <div className="field-label-row">
                <label htmlFor="password">Password</label>
              </div>

              <div className="password-wrapper">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  aria-describedby={error ? "login-error" : undefined}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((currentValue) => !currentValue)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {error && (
              <div id="login-error" className="login-error" role="alert">
                <span aria-hidden="true">!</span>
                <p>{error}</p>
              </div>
            )}

            <button type="submit" className="login-button" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
              {!loading && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <p className="signup-prompt">
            New to Squawk? <Link to="/signup">Create an account</Link>
          </p>
        </div>

        <p className="login-panel-footer">
          Protected by session-based authentication
        </p>
      </section>
    </main>
  );
}

export default Login;