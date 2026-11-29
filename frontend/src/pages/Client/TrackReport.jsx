import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Check, Copy, Search } from "lucide-react";
import ClientHeader from "../../Components/navbar/ClientHeader";
import axiosClient from "../../api/axiosClient";
import { ProgressStepper } from "../../Components/Elements/ProgressStepper";
import { STATUS_BADGE_MAP, PRIORITY_BADGE_MAP, formatPriorityLabel } from "../../utils/caseBadges";

const WORKFLOW_STAGES = [
  { key: "Reported", label: "Reported", title: "Report submitted", definition: "Your report and supporting files have been received." },
  { key: "Under Review", label: "Under Review", title: "Initial review", definition: "Staff are reviewing your report details and attached files." },
  { key: "Investigating", label: "Investigating", title: "Active investigation", definition: "An investigator is reviewing your files and working on the case." },
  { key: "Resolved", label: "Resolved", title: "Case resolved", definition: "The investigation is complete and findings are recorded." },
  { key: "Closed", label: "Closed", title: "Case closed", definition: "This case is now closed and archived." },
];

const formatDate = (value) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
};

const resolveStageIndex = (status) => {
  const direct = WORKFLOW_STAGES.findIndex((stage) => stage.key === status);
  if (direct >= 0) return direct;
  if (status === "OPEN") return 0;
  if (status === "IN_PROGRESS") return 2;
  if (status === "CONTAINED") return 3;
  if (status === "CLOSED") return 4;
  return 0;
};

export default function TrackReport() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTrackingId = searchParams.get("trackingId") || "";
  const [trackingId, setTrackingId] = useState(initialTrackingId);
  const [incident, setIncident] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [copyState, setCopyState] = useState({ status: "idle", message: "" });

  const findIncident = useCallback(async (value) => {
    const normalizedId = String(value || "").trim().toUpperCase().replace(/\s+/g, "");
    setIncident(null);
    setError("");
    setCopyState({ status: "idle", message: "" });

    if (!normalizedId) {
      setError("Enter your tracking code to check your report status.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await axiosClient.get(`/incidents/track/${encodeURIComponent(normalizedId)}`);
      setIncident(response.data.incident);
      setTrackingId(response.data.incident.trackingId);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We could not find a report with that tracking code. Check the code (CASE-YYYY-XXXXX) and try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialTrackingId) {
      setTrackingId(initialTrackingId);
      findIncident(initialTrackingId);
    }
  }, [findIncident, initialTrackingId]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isLoading) return;
    const normalized = trackingId.trim().toUpperCase().replace(/\s+/g, "");
    if (!normalized) {
      await findIncident("");
      return;
    }
    if (normalized !== initialTrackingId.trim().toUpperCase()) {
      setSearchParams({ trackingId: normalized }, { replace: true });
      return;
    }
    await findIncident(normalized);
  };

  const copyId = async () => {
    if (!incident?.trackingId) return;
    try {
      await navigator.clipboard.writeText(incident.trackingId);
      setCopyState({ status: "copied", message: "Tracking code copied." });
      window.setTimeout(() => setCopyState({ status: "idle", message: "" }), 1800);
    } catch {
      setCopyState({ status: "error", message: "Copy unavailable. Select and copy the code manually." });
    }
  };

  const currentStageIndex = incident ? resolveStageIndex(incident.status) : -1;
  const caseNotes = Array.isArray(incident?.notes) ? [...incident.notes].reverse() : [];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <ClientHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Check Report Status
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Enter your private tracking code (CASE-YYYY-XXXXX) to see where your report stands.
          </p>
        </header>

        <section aria-label="Report status lookup" className="ng-panel p-5 sm:p-6">
          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="tracking-id" className="mb-1.5 block text-sm font-medium text-ink">
              Tracking Code
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="tracking-id"
                type="text"
                value={trackingId}
                onChange={(event) => setTrackingId(event.target.value)}
                placeholder="CASE-2026-00001"
                autoComplete="off"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "tracking-error" : undefined}
                className="ng-input font-mono uppercase sm:flex-1"
              />
              <button type="submit" disabled={isLoading} className="ng-btn-primary sm:shrink-0">
                <Search size={16} aria-hidden="true" />
                <span>{isLoading ? "Checking..." : "Check Status"}</span>
              </button>
            </div>
          </form>

          {error && (
            <div
              id="tracking-error"
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-panel border border-status-danger-border bg-status-danger-bg p-3.5 text-sm leading-5 text-status-danger-fg"
            >
              <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                <AlertCircle size={18} />
              </span>
              <div>
                <p className="font-semibold">Report not found</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}
        </section>

        {isLoading && (
          <div role="status" className="ng-panel mt-6 p-8 text-center text-sm text-ink-secondary">
            Looking up your report status...
          </div>
        )}

        {!isLoading && !incident && !error && (
          <div className="ng-panel-muted mt-6 p-6 text-sm text-ink-muted">
            <p className="font-medium text-ink">Enter your tracking code above</p>
            <p className="mt-1">
              You will see the current stage of your report and any updates posted by an investigator. Need to send a new report?{" "}
              <Link to="/homepage/report" className="font-medium text-forensic underline hover:text-forensic-hover">
                Report an Incident
              </Link>.
            </p>
          </div>
        )}

        {incident && (
          <div aria-live="polite" className="mt-6 space-y-6">
            <section aria-label="Case summary" className="ng-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <code className="rounded-input border border-hairline-strong bg-muted-surface px-2.5 py-1 font-mono text-sm font-semibold text-ink tabular-nums">
                    {incident.trackingId}
                  </code>
                  <button
                    type="button"
                    onClick={copyId}
                    className="ng-btn-secondary min-h-[44px] px-3 py-1.5 text-xs"
                  >
                    {copyState.status === "copied" ? (
                      <Check size={14} aria-hidden="true" className="text-status-verified-fg" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    <span>{copyState.status === "copied" ? "Copied" : "Copy"}</span>
                  </button>
                  <span
                    role={copyState.status === "error" ? "alert" : "status"}
                    aria-live="polite"
                    className={
                      copyState.status === "error"
                        ? "text-xs font-medium text-status-danger-fg"
                        : copyState.status === "copied"
                          ? "sr-only"
                          : "sr-only"
                    }
                  >
                    {copyState.message}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className={`ng-badge ${STATUS_BADGE_MAP[incident.status] || "ng-badge-neutral"}`}>
                    Status: {incident.status}
                  </span>
                  {incident.priority && (
                    <span className={`ng-badge ${PRIORITY_BADGE_MAP[incident.priority] || "ng-badge-neutral"}`}>
                      Priority: {formatPriorityLabel(incident.priority)}
                    </span>
                  )}
                </div>
              </div>

              <h2 className="mt-4 text-xl font-semibold text-ink">{incident.title}</h2>

              <dl className="mt-4 grid gap-4 border-t border-hairline pt-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Category</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">{incident.category || "Not recorded"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Incident Date</dt>
                  <dd className="mt-1 text-sm font-medium text-ink tabular-nums">{formatDate(incident.incidentDate)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Date Reported</dt>
                  <dd className="mt-1 text-sm font-medium text-ink tabular-nums">{formatDate(incident.createdAt)}</dd>
                </div>
              </dl>
            </section>

            <section aria-label="Investigation progress">
              <ProgressStepper
                trackingStages={WORKFLOW_STAGES}
                currentStageIndex={currentStageIndex}
                incidentData={incident}
              />
            </section>

            <section aria-label="Investigator updates" className="ng-panel p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <h3 className="text-base font-semibold text-ink">Investigator Updates</h3>
                <span className="text-xs font-medium text-ink-muted tabular-nums">
                  {caseNotes.length} {caseNotes.length === 1 ? "update" : "updates"}
                </span>
              </div>

              {caseNotes.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {caseNotes.map((note, index) => (
                    <li
                      key={note._id || `${note.date}-${index}`}
                      className="rounded-panel border border-hairline bg-canvas p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                        <span className="font-mono font-semibold text-ink-secondary">
                          Update #{caseNotes.length - index}
                        </span>
                        {note.date && <time className="font-mono tabular-nums">{formatDate(note.date)}</time>}
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink">{note.text}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-ink-secondary">
                  No updates have been posted yet. Check back after an investigator reviews your report.
                </p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
