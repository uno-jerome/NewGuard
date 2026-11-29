import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import BrandMark from "../Components/BrandMark";

export default function Login() {
  const navigate = useNavigate();
  const { login, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");

  const handleLogin = async (event) => {
    event.preventDefault();
    if (loading) return;
    setError("");

    const errors = {};
    const identifier = email.trim();
    if (!identifier) errors.email = "Enter your staff username or email address.";
    if (!password) errors.password = "Enter your password.";

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const loginEmail = identifier.includes("@") ? identifier : `${identifier}@newguard.local`;
    const result = await login(loginEmail, password);
    if (!result.success) {
      setError(result.message);
      return;
    }

    navigate(result.user.role === "ADMIN" ? "/admin" : "/analyst");
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="border-b border-white/15 bg-authority text-ink-inverse">
        <div className="mx-auto flex min-h-[60px] max-w-6xl items-center px-4 sm:px-6">
          <div className="inline-flex min-h-[44px] items-center py-1">
            <BrandMark variant="inverse" subtitle="Staff Portal" />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6"
      >
        <section className="w-full max-w-md rounded-panel border border-hairline-strong bg-surface p-6 sm:p-8">
          <header className="border-b border-hairline pb-5">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Staff Sign In
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Sign in with your NewGuard staff account to manage cases and evidence.
            </p>
          </header>

          <form onSubmit={handleLogin} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="staff-email" className="mb-1.5 block text-sm font-medium text-ink">
                Username or Email <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
              </label>
              <input
                id="staff-email"
                name="email"
                type="text"
                autoComplete="username"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: "" }));
                }}
                placeholder="analyst or analyst@newguard.local"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                className="ng-input"
                required
              />
              {fieldErrors.email && (
                <p id="login-email-error" role="alert" className="mt-1 text-sm text-status-danger-fg">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="staff-password" className="mb-1.5 block text-sm font-medium text-ink">
                Password <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <input
                  id="staff-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
                  }}
                  placeholder="Enter password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                  className="ng-input pr-24"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-0.5 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center gap-1 rounded-input px-2.5 text-xs font-medium text-ink-secondary hover:bg-muted-surface hover:text-ink"
                >
                  {showPassword ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
              {fieldErrors.password && (
                <p id="login-password-error" role="alert" className="mt-1 text-sm text-status-danger-fg">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-panel border border-status-danger-border bg-status-danger-bg p-3 text-sm leading-5 text-status-danger-fg"
              >
                <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                  <AlertCircle size={17} />
                </span>
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="ng-btn-primary w-full">
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
