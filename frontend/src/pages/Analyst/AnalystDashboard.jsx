import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ChevronLeft, ChevronRight, Eye, RefreshCw, Search, UserCheck, X } from "lucide-react";
import AnalystHeader from "../../Components/navbar/AnalystHeader";
import axiosClient from "../../api/axiosClient";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { STATUS_BADGE_MAP, PRIORITY_BADGE_MAP } from "../../utils/caseBadges";

const PAGE_LIMIT = 100;

const formatDate = (date) => {
  if (!date) return "Not recorded";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? "Not recorded" : parsed.toLocaleDateString("en-CA");
};

export default function AnalystDashboard({ showHeader = true, showInspect = true, adminMode = false }) {
  const navigate = useNavigate();
  const [incidents, setIncidents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalIncidents, setTotalIncidents] = useState(0);
  const [summaryCounts, setSummaryCounts] = useState({
    total: 0,
    pendingReview: 0,
    highCritical: 0,
    investigating: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [analysts, setAnalysts] = useState([]);
  const [assignmentIncident, setAssignmentIncident] = useState(null);
  const [assigningAnalystId, setAssigningAnalystId] = useState("");
  const [assignmentError, setAssignmentError] = useState("");
  const assignDialogRef = useRef(null);

  const closeAssignDialog = useCallback(() => setAssignmentIncident(null), []);
  useDialogFocus(assignDialogRef, Boolean(adminMode && assignmentIncident), closeAssignDialog);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadIncidents = useCallback(async (targetPage = page) => {
    setIsLoading(true);
    setError("");
    try {
      const params = { page: targetPage, limit: PAGE_LIMIT };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const response = await axiosClient.get("/incidents", { params });
      const list = response.data.incidents || [];
      setIncidents(list);
      setTotalIncidents(Number.isFinite(response.data.total) ? response.data.total : list.length);
      setTotalPages(Math.max(1, Number(response.data.pages) || 1));
      if (response.data.summary) {
        setSummaryCounts(response.data.summary);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load submitted cases.");
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, page, priorityFilter, statusFilter]);

  useEffect(() => {
    loadIncidents(page);
  }, [loadIncidents, page]);

  const loadAnalysts = useCallback(async () => {
    try {
      const response = await axiosClient.get("/auth/users");
      setAnalysts(
        (response.data.users || []).filter((user) => ["INVESTIGATOR", "ANALYST"].includes(user.role))
      );
    } catch (requestError) {
      setAssignmentError(requestError.response?.data?.message || "Unable to load investigators.");
    }
  }, []);

  useEffect(() => {
    if (adminMode) loadAnalysts();
  }, [adminMode, loadAnalysts]);

  const assignIncident = async (analystId) => {
    if (!assignmentIncident || assigningAnalystId) return;
    setAssigningAnalystId(analystId);
    setAssignmentError("");
    try {
      await axiosClient.patch(`/incidents/${assignmentIncident._id}/assign`, { analystId });
      await Promise.all([loadIncidents(), loadAnalysts()]);
      setAssignmentIncident(null);
    } catch (requestError) {
      setAssignmentError(requestError.response?.data?.message || "Unable to assign this case.");
    } finally {
      setAssigningAnalystId("");
    }
  };

  const displayedIncidents = incidents;

  const metrics = useMemo(
    () => [
      { label: "Total Cases", value: summaryCounts.total, note: adminMode ? "All submitted cases" : "Assigned to you" },
      { label: "Pending Review", value: summaryCounts.pendingReview, note: "Reported or under review" },
      { label: "High / Critical", value: summaryCounts.highCritical, note: "High or critical" },
      { label: "Investigating", value: summaryCounts.investigating, note: "In progress" },
    ],
    [adminMode, summaryCounts]
  );

  const hasActiveFilters = Boolean(search.trim() || statusFilter || priorityFilter);
  const caseRoutePrefix = adminMode ? "/admin/case-update" : "/analyst/case-update";

  return (
    <>
      {showHeader && <AnalystHeader />}
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-8">
        <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              {adminMode ? "All Cases" : "My Assigned Cases"}
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              {adminMode
                ? "Review incoming reports, assign investigators, and open case files."
                : "Review your assigned cases, verify evidence files, and post updates."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadIncidents(page)}
            disabled={isLoading}
            className="ng-btn-secondary shrink-0 self-start sm:self-auto"
          >
            <RefreshCw size={15} aria-hidden="true" className={isLoading ? "animate-spin" : ""} />
            <span>{isLoading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </header>

        <section aria-label="Case summary counts" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="ng-panel px-4 py-3.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{metric.label}</p>
              <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{metric.value}</p>
              <p className="mt-0.5 text-xs text-ink-secondary">{metric.note}</p>
            </div>
          ))}
        </section>

        {error && (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm leading-5 text-status-danger-fg"
          >
            <div className="flex items-start gap-2">
              <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                <AlertCircle size={17} />
              </span>
              <span>{error}</span>
            </div>
            <button type="button" onClick={() => loadIncidents(page)} className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]">
              Retry
            </button>
          </div>
        )}

        <section aria-label="Filter cases" className="ng-panel mt-6 p-4">
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-12 md:items-end">
            <div className="sm:col-span-2 md:col-span-5">
              <label htmlFor="case-search" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Search Cases
              </label>
              <div className="relative">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                />
                <input
                  id="case-search"
                  type="text"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Tracking ID, title, category, or complainant"
                  className="ng-input pl-9"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="status-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Status
              </label>
              <select
                id="status-filter"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className="ng-input"
              >
                <option value="">All Statuses</option>
                <option value="Reported">Reported</option>
                <option value="Under Review">Under Review</option>
                <option value="Investigating">Investigating</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="priority-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Priority
              </label>
              <select
                id="priority-filter"
                value={priorityFilter}
                onChange={(event) => {
                  setPriorityFilter(event.target.value);
                  setPage(1);
                }}
                className="ng-input"
              >
                <option value="">All Priorities</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 sm:col-span-2 md:col-span-2 md:flex-col md:items-end md:justify-end">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setDebouncedSearch("");
                    setStatusFilter("");
                    setPriorityFilter("");
                    setPage(1);
                  }}
                  className="inline-flex min-h-[44px] items-center text-xs font-semibold text-forensic underline hover:text-forensic-hover lg:min-h-[36px]"
                >
                  Clear Filters
                </button>
              )}
              <span className="text-xs text-ink-muted tabular-nums">
                Showing {displayedIncidents.length} of {totalIncidents}
              </span>
            </div>
          </div>
        </section>

        <section aria-label="Submitted cases" className="ng-panel mt-4 overflow-hidden">
          {isLoading ? (
            <div role="status" className="p-10 text-center text-sm text-ink-secondary">
              Loading cases...
            </div>
          ) : displayedIncidents.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-ink">
                {!hasActiveFilters ? "No cases yet" : "No cases match your filters"}
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                {!hasActiveFilters
                  ? adminMode
                    ? "Submitted incident reports will appear here as soon as they are filed."
                    : "Cases assigned to your account by an administrator will appear here."
                  : "Adjust or clear the search query, status, or priority filter to view more cases."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setDebouncedSearch("");
                    setStatusFilter("");
                    setPriorityFilter("");
                    setPage(1);
                  }}
                  className="ng-btn-secondary mt-4"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="max-h-[65vh] overflow-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-hairline-strong bg-muted-surface text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3">Tracking ID</th>
                    <th scope="col" className="px-4 py-3">Incident Title</th>
                    <th scope="col" className="px-4 py-3">Category</th>
                    <th scope="col" className="px-4 py-3">Priority</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">{adminMode ? "Assigned To" : "Complainant"}</th>
                    <th scope="col" className="px-4 py-3">Incident Date</th>
                    {(showInspect || adminMode) && (
                      <th scope="col" className="px-4 py-3 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-surface">
                  {displayedIncidents.map((incident) => {
                    const isAssigned = Boolean(
                      incident.assignedTo &&
                        (typeof incident.assignedTo === "object" ? incident.assignedTo.name : true)
                    );
                    const assigneeName =
                      typeof incident.assignedTo === "object" && incident.assignedTo?.name
                        ? incident.assignedTo.name
                        : "Unassigned";

                    return (
                      <tr key={incident._id} className="transition-colors duration-150 hover:bg-canvas">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink tabular-nums">
                          {incident.trackingId}
                        </td>
                        <td className="max-w-[260px] px-4 py-3 font-medium text-ink">
                          <span className="line-clamp-2">{incident.title}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                          {incident.category}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className={`ng-badge ${PRIORITY_BADGE_MAP[incident.priority] || "ng-badge-neutral"}`}>
                            {incident.priority}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className={`ng-badge ${STATUS_BADGE_MAP[incident.status] || "ng-badge-neutral"}`}>
                            {incident.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                          {adminMode ? (
                            isAssigned ? (
                              <span className="font-medium text-ink">{assigneeName}</span>
                            ) : (
                              <span className="text-ink-muted">Unassigned</span>
                            )
                          ) : (
                            incident.complainantName || "Anonymous"
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-secondary tabular-nums">
                          {formatDate(incident.incidentDate)}
                        </td>
                        {(showInspect || adminMode) && (
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {showInspect && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(`${caseRoutePrefix}?trackingId=${encodeURIComponent(incident.trackingId)}`)
                                  }
                                  className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                                >
                                  <Eye size={14} aria-hidden="true" />
                                  <span>Open</span>
                                </button>
                              )}
                              {adminMode && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAssignmentIncident({
                                      ...incident,
                                      assignedTo: isAssigned ? incident.assignedTo : null,
                                    });
                                    setAssignmentError("");
                                  }}
                                  className={
                                    isAssigned
                                      ? "ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                                      : "ng-btn-primary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                                  }
                                >
                                  <UserCheck size={14} aria-hidden="true" />
                                  <span>{isAssigned ? "Reassign" : "Assign"}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && !isLoading && (
            <nav
              aria-label="Case list pagination"
              className="flex items-center justify-between border-t border-hairline bg-surface px-4 py-3"
            >
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page === 1}
                className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[38px]"
              >
                <ChevronLeft size={15} aria-hidden="true" />
                <span>Previous</span>
              </button>
              <span className="font-mono text-xs text-ink-secondary tabular-nums">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[38px]"
              >
                <span>Next</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </nav>
          )}
        </section>
      </main>

      {adminMode && assignmentIncident && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-authority/60 p-4"
          onClick={closeAssignDialog}
        >
          <section
            ref={assignDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="assignment-title"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-modal border border-hairline-strong bg-surface p-6"
          >
            <header className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-forensic">
                  {assignmentIncident.trackingId}
                </p>
                <h2 id="assignment-title" className="mt-1 text-lg font-semibold text-ink">
                  {assignmentIncident.assignedTo ? "Reassign Investigator" : "Assign Investigator"}
                </h2>
                <p className="mt-0.5 text-sm text-ink-secondary">{assignmentIncident.title}</p>
              </div>
              <button
                type="button"
                onClick={closeAssignDialog}
                aria-label="Close assignment dialog"
                className="ng-btn-secondary min-h-[44px] min-w-[44px] p-2"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>

            {assignmentError && (
              <p
                role="alert"
                className="mt-4 rounded-panel border border-status-danger-border bg-status-danger-bg px-3 py-2 text-sm text-status-danger-fg"
              >
                {assignmentError}
              </p>
            )}

            <div className="mt-4 max-h-[55vh] space-y-2.5 overflow-y-auto">
              {analysts.map((analyst) => {
                const analystId = analyst._id || analyst.id;
                const isCurrent =
                  assignmentIncident.assignedTo &&
                  String(assignmentIncident.assignedTo._id || assignmentIncident.assignedTo) === String(analystId);

                return (
                  <div
                    key={analystId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-hairline bg-canvas p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{analyst.name}</p>
                      <p className="truncate font-mono text-xs text-ink-muted">{analyst.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-input border border-hairline-strong bg-surface px-2 py-0.5 font-mono text-xs text-ink-secondary tabular-nums">
                        {analyst.assignedCaseCount || 0} {analyst.assignedCaseCount === 1 ? "case" : "cases"}
                      </span>
                      {isCurrent ? (
                        <span className="ng-badge ng-badge-verified">Current Assignee</span>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(assigningAnalystId)}
                          onClick={() => assignIncident(analystId)}
                          className="ng-btn-primary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                        >
                          {assigningAnalystId === analystId ? "Assigning..." : "Assign"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {analysts.length === 0 && (
                <p className="rounded-panel border border-hairline bg-canvas p-4 text-center text-sm text-ink-secondary">
                  No active investigators are available. Add a staff account on the Staff page first.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
