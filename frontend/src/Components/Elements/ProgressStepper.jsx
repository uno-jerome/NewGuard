import { Check, Clock } from "lucide-react";

const formatDateTime = (dateString) => {
  if (!dateString) return "Pending";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "Pending";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const stateOf = (index, currentStageIndex) =>
  index < currentStageIndex ? "completed" : index === currentStageIndex ? "current" : "pending";

export function ProgressStepper({ trackingStages, currentStageIndex, incidentData }) {
  return (
    <div className="ng-panel p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
        <div>
          <h3 className="text-base font-semibold text-ink">Report Progress</h3>
          <p className="mt-0.5 text-sm text-ink-secondary">
            Follow your report through five stages from submission to closure.
          </p>
        </div>
        <span className="rounded-input border border-hairline-strong bg-muted-surface px-2.5 py-1 font-mono text-xs font-semibold text-ink tabular-nums">
          Stage {currentStageIndex + 1} of {trackingStages.length}
        </span>
      </div>

      <ol className="mt-5 space-y-3">
        {trackingStages.map((stage, index) => {
          const state = stateOf(index, currentStageIndex);
          const isCompleted = state === "completed";
          const isCurrent = state === "current";

          return (
            <li
              key={stage.key}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-start gap-3.5 rounded-panel border p-4 ${
                isCurrent
                  ? "border-forensic bg-forensic-tint/60"
                  : isCompleted
                    ? "border-status-verified-border bg-status-verified-bg/60"
                    : "border-hairline bg-canvas"
              }`}
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-input border font-mono text-xs font-semibold tabular-nums ${
                  isCompleted
                    ? "ng-step-completed"
                    : isCurrent
                      ? "border-forensic-solid bg-forensic-solid text-white"
                      : "border-hairline-strong bg-surface text-ink-muted"
                }`}
              >
                {isCompleted ? <Check size={14} strokeWidth={2.5} /> : index + 1}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{stage.label}</span>
                    <span
                      className={`ng-badge ${
                        isCompleted
                          ? "ng-badge-verified"
                          : isCurrent
                            ? "ng-badge-active"
                            : "ng-badge-neutral"
                      }`}
                    >
                      {isCompleted ? "Completed" : isCurrent ? "Current Stage" : "Pending"}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted tabular-nums">
                    <Clock size={12} aria-hidden="true" className="shrink-0" />
                    <span>
                      {isCompleted
                        ? index === 0
                          ? formatDateTime(incidentData?.createdAt)
                          : "Completed"
                        : isCurrent
                          ? `Updated ${formatDateTime(incidentData?.updatedAt || incidentData?.createdAt)}`
                          : "Pending"}
                    </span>
                  </span>
                </div>

                <p className="mt-1 text-sm text-ink-secondary">{stage.definition}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
