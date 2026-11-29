import { useEffect, useRef, useState } from "react";
import { AlertCircle, Eye, EyeOff, X } from "lucide-react";
import { useDialogFocus } from "../../hooks/useDialogFocus";

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

const INITIAL_VALUES = {
  name: "",
  username: "",
  password: "",
  role: "INVESTIGATOR",
};

export function ProvisionStaffModal({ isOpen, onSave, onClose, serverError, isSubmitting = false }) {
  const [values, setValues] = useState(INITIAL_VALUES);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const dialogRef = useRef(null);

  useDialogFocus(dialogRef, isOpen, onClose);

  useEffect(() => {
    if (!isOpen) {
      setValues(INITIAL_VALUES);
      setErrors({});
      setShowPassword(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const setField = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedName = values.name.trim();
    const trimmedUsername = values.username.trim();
    if (!trimmedName) nextErrors.name = "Enter the staff member's full name.";
    if (!trimmedUsername) {
      nextErrors.username = "Enter a username.";
    } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
      nextErrors.username = "Use letters, numbers, dots, underscores, or hyphens only.";
    }
    if (!values.password) {
      nextErrors.password = "Enter a password.";
    } else if (values.password.length < 8 || !/[^A-Za-z0-9]/.test(values.password)) {
      nextErrors.password = "Password must be at least 8 characters and include at least one special character.";
    }
    return nextErrors;
  };

  const submit = (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const username = values.username.trim();
    onSave({
      name: values.name.trim(),
      username,
      email: `${username.toLowerCase()}@newguard.local`,
      password: values.password,
      role: values.role,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-authority/60 p-4"
      onClick={onClose}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="provision-staff-title"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-modal border border-hairline-strong bg-surface p-6"
      >
        <header className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <h2 id="provision-staff-title" className="text-lg font-semibold text-ink">
              Add New Staff
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Create a login for a new investigator or analyst.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="ng-btn-secondary min-h-[44px] min-w-[44px] p-2"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="staff-name" className="mb-1.5 block text-sm font-medium text-ink">
              Full Name <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
            </label>
            <input
              id="staff-name"
              type="text"
              value={values.name}
              onChange={(event) => setField("name", event.target.value)}
              placeholder="Enter full name"
              required
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "error-staff-name" : undefined}
              className="ng-input"
            />
            {errors.name && (
              <p id="error-staff-name" role="alert" className="mt-1 text-xs text-status-danger-fg">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="staff-username" className="mb-1.5 block text-sm font-medium text-ink">
              Staff Username <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
            </label>
            <div className="flex items-stretch">
              <input
                id="staff-username"
                type="text"
                value={values.username}
                onChange={(event) => setField("username", event.target.value)}
                placeholder="e.g. j.reyes"
                maxLength={64}
                autoCapitalize="none"
                autoComplete="off"
                required
                aria-invalid={Boolean(errors.username)}
                aria-describedby={errors.username ? "error-staff-username" : undefined}
                className="ng-input min-w-0 flex-1 rounded-r-none"
              />
              <span className="inline-flex shrink-0 items-center rounded-r-input border border-l-0 border-hairline-strong bg-muted-surface px-2.5 font-mono text-xs text-ink-muted">
                @newguard.local
              </span>
            </div>
            {errors.username && (
              <p id="error-staff-username" role="alert" className="mt-1 text-xs text-status-danger-fg">
                {errors.username}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="staff-role" className="mb-1.5 block text-sm font-medium text-ink">
              Role
            </label>
            <select
              id="staff-role"
              value={values.role}
              onChange={(event) => setField("role", event.target.value)}
              className="ng-input"
            >
              <option value="INVESTIGATOR">Investigator</option>
              <option value="ANALYST">Analyst</option>
            </select>
          </div>

          <div>
            <label htmlFor="staff-password" className="mb-1.5 block text-sm font-medium text-ink">
              Password <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
            </label>
            <div className="relative">
              <input
                id="staff-password"
                type={showPassword ? "text" : "password"}
                value={values.password}
                onChange={(event) => setField("password", event.target.value)}
                placeholder="At least 8 characters with a symbol"
                minLength={8}
                autoComplete="new-password"
                required
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "error-staff-password" : "hint-staff-password"}
                className="ng-input pr-24"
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
            {errors.password ? (
              <p id="error-staff-password" role="alert" className="mt-1 text-xs text-status-danger-fg">
                {errors.password}
              </p>
            ) : (
              <p id="hint-staff-password" className="mt-1 text-xs text-ink-muted">
                Use at least 8 characters including one special character (e.g., !@#$%).
              </p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-panel border border-status-danger-border bg-status-danger-bg px-3 py-2 text-sm leading-5 text-status-danger-fg"
            >
              <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                <AlertCircle size={17} />
              </span>
              <span>{serverError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 border-t border-hairline pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="ng-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="ng-btn-primary">
              {isSubmitting ? "Adding..." : "Add Staff"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
