import { useState } from "react";
import { Lock, Mail, Sparkles, User, Wallet } from "lucide-react";
import BackgroundDecor from "../components/BackgroundDecor";
import { useAuth } from "../context/AuthContext";
import { extractApiError } from "../services/api";

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState({
    fullName: "",
    email: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === "register";

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleChange = (field) => (e) => {
    setError("");
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (isRegister && values.fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!values.email.trim() || !values.email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!values.password || values.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(values.fullName.trim(), values.email.trim(), values.password);
      } else {
        await login(values.email.trim(), values.password);
      }
    } catch (err) {
      setError(extractApiError(err, "Authentication failed. Please check your details."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <BackgroundDecor />
      <main className="auth-shell">
        <section className="card glass-card auth-card" aria-labelledby="authTitle">
          <div className="auth-brand">
            <div className="brand-logo" aria-hidden="true">
              <Wallet className="brand-wallet-icon" />
              <Sparkles className="brand-sparkle" />
            </div>
            <div>
              <h1 className="auth-brand-title" id="authTitle">
                SpendWise <span className="brand-ai">AI</span>
              </h1>
              <p className="auth-brand-subtitle">Your Smart Expense Companion</p>
            </div>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={`auth-tab${!isRegister ? " is-active" : ""}`}
              onClick={() => handleModeSwitch("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={`auth-tab${isRegister ? " is-active" : ""}`}
              onClick={() => handleModeSwitch("register")}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="auth-error-banner" role="alert">
              {error}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {isRegister && (
              <div className="auth-field">
                <label className="form-label" htmlFor="authFullName">
                  Full Name
                </label>
                <div className="auth-input-wrap">
                  <User className="auth-input-icon" aria-hidden="true" />
                  <input
                    id="authFullName"
                    type="text"
                    className="form-input auth-input"
                    placeholder="Enter your full name"
                    value={values.fullName}
                    onChange={handleChange("fullName")}
                    autoComplete="name"
                    required
                  />
                </div>
              </div>
            )}

            <div className="auth-field">
              <label className="form-label" htmlFor="authEmail">
                Email Address
              </label>
              <div className="auth-input-wrap">
                <Mail className="auth-input-icon" aria-hidden="true" />
                <input
                  id="authEmail"
                  type="email"
                  className="form-input auth-input"
                  placeholder="Enter your email"
                  value={values.email}
                  onChange={handleChange("email")}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="auth-field">
              <label className="form-label" htmlFor="authPassword">
                Password
              </label>
              <div className="auth-input-wrap">
                <Lock className="auth-input-icon" aria-hidden="true" />
                <input
                  id="authPassword"
                  type="password"
                  className="form-input auth-input"
                  placeholder="Enter password (min 6 chars)"
                  value={values.password}
                  onChange={handleChange("password")}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary auth-submit-btn"
              disabled={submitting}
            >
              {submitting
                ? isRegister
                  ? "Creating Account..."
                  : "Signing In..."
                : isRegister
                ? "Create Account"
                : "Sign In"}
            </button>
          </form>

          <p className="auth-footer-note">
            {isRegister
              ? "Your expenses and monthly budgets are stored securely for your account."
              : "Sign in to access your Dashboard, Transactions, Analytics, and Settings."}
          </p>
        </section>
      </main>
    </>
  );
}
