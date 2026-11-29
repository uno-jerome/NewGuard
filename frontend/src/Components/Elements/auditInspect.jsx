import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { AUDIT_ACTION_BADGES, AUDIT_ROLE_BADGES } from "../../utils/caseBadges";
import { useDialogFocus } from "../../hooks/useDialogFocus";

const formatFullTimestamp = (value) => {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
};

const formatActor = (actor) => {
  if (!actor || actor === "PUBLIC_ANONYMOUS") return "Public (Anonymous)";
  return actor;
};

export function AuditLogInspectorModal({ entry, onClose }) {
  const [copyState, setCopyState] = useState({ status: "idle", message: "" });
  const dialogRef = useRef(null);

  useDialogFocus(dialogRef, Boolean(entry), onClose);

  useEffect(() => {
    setCopyState({ status: "idle", message: "" });
  }, [entry]);

  if (!entry) return null;

  const hashValue = entry.calculatedHash || entry.sha256 || "";
  const ipValue = entry.ip || "Not recorded";
  const actionMeta = AUDIT_ACTION_BADGES[entry.action] || { label: entry.action || "Unknown", badgeClass: "ng-badge-neutral" };
  const roleBadgeClass = AUDIT_ROLE_BADGES[entry.role] || "ng-badge-neutral";

  const copyHash = async () => {
    if (!hashValue) return;
    try {
      await navigator.clipboard.writeText(hashValue);
      setCopyState({ status: "copied", message: "SHA-256 hash copied." });
      window.setTimeout(() => setCopyState({ status: "idle", message: "" }), 1600);
    } catch {
      setCopyState({ status: "error", message: "Copy unavailable. Select and copy the hash manually." });
    }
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
        aria-labelledby="audit-inspector-title"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-modal border border-hairline-strong bg-surface p-6"
      >
        <header className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <h2 id="audit-inspector-title" className="text-lg font-semibold text-ink">
              Audit Record Details
            </h2>
            <p className="mt-1 font-mono text-xs text-ink-muted">
              Record ID: {entry.id || "Not recorded"}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close details"
            onClick={onClose}
            className="ng-btn-secondary min-h-[44px] min-w-[44px] p-2"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Action</dt>
            <dd className="mt-1">
              <span className={`ng-badge ${actionMeta.badgeClass}`}>{actionMeta.label}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Role</dt>
            <dd className="mt-1">
              <span className={`ng-badge ${roleBadgeClass}`}>{entry.role || "System"}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Performed By</dt>
            <dd className="mt-1 text-sm font-medium text-ink">{formatActor(entry.actor)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Client IP</dt>
            <dd className="mt-1 font-mono text-sm text-ink tabular-nums">{ipValue}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Case Reference</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
              {entry.incidentId || "None"}
            </dd>
            {entry.incidentTitle && (
              <dd className="mt-0.5 text-xs text-ink-secondary">{entry.incidentTitle}</dd>
            )}
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Timestamp (UTC)</dt>
            <dd className="mt-1 font-mono text-xs text-ink tabular-nums">
              {formatFullTimestamp(entry.timestamp)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 border-t border-hairline pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Details
          </h3>
          <div className="mt-2 rounded-panel border border-hairline bg-canvas p-3.5 text-sm leading-relaxed text-ink">
            {entry.details || "No additional details recorded for this entry."}
          </div>
        </div>

        {hashValue && (
          <div className="mt-4 rounded-panel border border-hairline-strong bg-muted-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Recorded SHA-256 Hash
              </span>
              <button
                type="button"
                onClick={copyHash}
                className="ng-btn-secondary min-h-[44px] px-3 py-1.5 text-xs lg:min-h-[36px]"
              >
                {copyState.status === "copied" ? (
                  <Check size={13} aria-hidden="true" className="text-status-verified-fg" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                <span>{copyState.status === "copied" ? "Copied" : "Copy Hash"}</span>
              </button>
            </div>
            <code className="mt-2 block break-all font-mono text-xs text-ink">{hashValue}</code>
            {copyState.message && (
              <p
                role={copyState.status === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`mt-1.5 text-xs font-medium ${
                  copyState.status === "error" ? "text-status-danger-fg" : "text-status-verified-fg"
                }`}
              >
                {copyState.message}
              </p>
            )}
          </div>
        )}

        <footer className="mt-6 flex justify-end border-t border-hairline pt-4">
          <button type="button" onClick={onClose} className="ng-btn-secondary">
            Close
          </button>
        </footer>
      </section>
    </div>
  );
}
