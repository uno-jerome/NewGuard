import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Eye, RefreshCw, Search } from "lucide-react";
import AdminHeader from "../../Components/navbar/AdminHeader";
import { AuditLogInspectorModal } from "../../Components/Elements/auditInspect";
import axiosClient from "../../api/axiosClient";
import { AUDIT_ACTION_BADGES, AUDIT_ROLE_BADGES } from "../../utils/caseBadges";

const EMPTY_FILTERS = { action: "", incidentId: "", startDate: "", endDate: "" };
const ENTRIES_PER_PAGE = 15;

function ActionBadge({ action }) {
  const meta = AUDIT_ACTION_BADGES[action] || { label: action || "Unknown", badgeClass: "ng-badge-neutral" };
  return <span className={`ng-badge ${meta.badgeClass}`}>{meta.label}</span>;
}

function RoleBadge({ role }) {
  const badgeClass = AUDIT_ROLE_BADGES[role] || "ng-badge-neutral";
  return <span className={`ng-badge ${badgeClass}`}>{role || "System"}</span>;
}

const formatTimestamp = (value) => {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
};

export default function AuditLog() {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [inspectedEntry, setInspectedEntry] = useState(null);
  const [liveEntries, setLiveEntries] = useState([]);
  const [incidentOptions, setIncidentOptions] = useState([]);
  const [fetchError, setFetchError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const searchInputRef = useRef(null);

  const loadAuditLog = useCallback(async () => {
    setIsLoading(true);
    setFetchError("");
    try {
      const { data } = await axiosClient.get("/incidents/audit");
      setLiveEntries(Array.isArray(data.entries) ? data.entries : []);
      setIncidentOptions(Array.isArray(data.incidentOptions) ? data.incidentOptions : []);
    } catch (err) {
      setLiveEntries([]);
      setFetchError(err?.response?.data?.message || "Failed to load chain-of-custody records.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAuditLog();
  }, [loadAuditLog]);

  useEffect(() => {
    const handleSlashShortcut = (event) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    document.addEventListener("keydown", handleSlashShortcut);
    return () => document.removeEventListener("keydown", handleSlashShortcut);
  }, []);

  const filteredEntries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return liveEntries.filter((entry) => {
      const matchesQuery =
        !normalizedQuery ||
        [entry.actor, entry.role, entry.ip, entry.details, entry.action, entry.incidentId, entry.calculatedHash]
          .some((value) => String(value ?? "").toLowerCase().includes(normalizedQuery));

      const matchesAction = !filters.action || entry.action === filters.action;
      const matchesIncident = !filters.incidentId || entry.incidentId === filters.incidentId;

      const entryDate = new Date(entry.timestamp);
      const startDate = filters.startDate ? new Date(`${filters.startDate}T00:00:00`) : null;
      const endDate = filters.endDate ? new Date(`${filters.endDate}T23:59:59`) : null;

      const matchesStartDate = !startDate || entryDate >= startDate;
      const matchesEndDate = !endDate || entryDate <= endDate;

      return matchesQuery && matchesAction && matchesIncident && matchesStartDate && matchesEndDate;
    });
  }, [liveEntries, filters, query]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / ENTRIES_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visibleEntries = filteredEntries.slice(
    (safePage - 1) * ENTRIES_PER_PAGE,
    safePage * ENTRIES_PER_PAGE
  );

  const hasFilters = Boolean(
    query.trim() || filters.action || filters.incidentId || filters.startDate || filters.endDate
  );

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setQuery("");
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  return (
    <>
      <AdminHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-8">
        <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Chain of Custody Audit Log
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Complete record of file uploads, views, downloads, integrity checks, case assignments, and exports.
            </p>
          </div>
          <button
            type="button"
            onClick={loadAuditLog}
            disabled={isLoading}
            className="ng-btn-secondary shrink-0 self-start sm:self-auto"
          >
            <RefreshCw size={15} aria-hidden="true" className={isLoading ? "animate-spin" : ""} />
            <span>{isLoading ? "Refreshing..." : "Refresh"}</span>
          </button>
        </header>

        <section aria-label="Audit log filters" className="ng-panel mt-6 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="audit-search" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Search Audit Log
              </label>
              <div className="relative">
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                />
                <input
                  ref={searchInputRef}
                  id="audit-search"
                  type="text"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search actor, case ID, IP, details, or hash (press /)"
                  className="ng-input pl-9"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="audit-action-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Action Type
              </label>
              <select
                id="audit-action-filter"
                value={filters.action}
                onChange={(event) => updateFilter("action", event.target.value)}
                className="ng-input"
              >
                <option value="">All Actions</option>
                {Object.entries(AUDIT_ACTION_BADGES).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="audit-case-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Case ID
              </label>
              <select
                id="audit-case-filter"
                value={filters.incidentId}
                onChange={(event) => updateFilter("incidentId", event.target.value)}
                className="ng-input font-mono text-sm"
              >
                <option value="">All Cases</option>
                {incidentOptions.map((incident) => (
                  <option key={incident.id} value={incident.id}>
                    {incident.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="audit-start-date" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                From Date
              </label>
              <input
                id="audit-start-date"
                type="date"
                value={filters.startDate}
                onChange={(event) => updateFilter("startDate", event.target.value)}
                className="ng-input tabular-nums"
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="audit-end-date" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                To Date
              </label>
              <input
                id="audit-end-date"
                type="date"
                value={filters.endDate}
                onChange={(event) => updateFilter("endDate", event.target.value)}
                className="ng-input tabular-nums"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-xs text-ink-muted">
            <span className="font-mono tabular-nums">
              Showing {filteredEntries.length === 0 ? 0 : (safePage - 1) * ENTRIES_PER_PAGE + 1} to{" "}
              {Math.min(safePage * ENTRIES_PER_PAGE, filteredEntries.length)} of {filteredEntries.length} matching records
              {liveEntries.length !== filteredEntries.length ? ` (${liveEntries.length} total)` : ""}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[44px] items-center font-semibold text-forensic underline hover:text-forensic-hover lg:min-h-[36px]"
              >
                Clear All Filters
              </button>
            )}
          </div>
        </section>

        {fetchError && (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm leading-5 text-status-danger-fg"
          >
            <div className="flex items-start gap-2">
              <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                <AlertCircle size={17} />
              </span>
              <span>{fetchError}</span>
            </div>
            <button type="button" onClick={loadAuditLog} className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]">
              Retry
            </button>
          </div>
        )}

        <section aria-label="Chain of custody log" className="ng-panel mt-4 overflow-hidden">
          {isLoading ? (
            <div role="status" className="p-10 text-center text-sm text-ink-secondary">
              Loading Chain of Custody records...
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-ink">
                {liveEntries.length === 0 ? "No audit entries recorded yet" : "No matching audit records"}
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                {liveEntries.length === 0
                  ? "Activity records will appear here as reports are submitted and reviewed."
                  : "Adjust your search terms, action filter, case selector, or date range."}
              </p>
              {hasFilters && (
                <button type="button" onClick={resetFilters} className="ng-btn-secondary mt-4">
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="max-h-[65vh] overflow-auto">
                <table className="w-full min-w-[920px] border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 border-b border-hairline-strong bg-muted-surface text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3">Timestamp</th>
                      <th scope="col" className="px-4 py-3">Action</th>
                      <th scope="col" className="px-4 py-3">Case ID</th>
                      <th scope="col" className="px-4 py-3">Actor &amp; Role</th>
                      <th scope="col" className="px-4 py-3">Client IP</th>
                      <th scope="col" className="px-4 py-3">Details</th>
                      <th scope="col" className="px-4 py-3 text-right">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline bg-surface">
                    {visibleEntries.map((entry) => {
                      const isTamper = entry.action === "VERIFY_FAIL";
                      return (
                        <tr
                          key={entry.id}
                          className={`transition-colors duration-150 ${
                            isTamper ? "bg-status-danger-bg/60 hover:bg-status-danger-bg" : "hover:bg-canvas"
                          }`}
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-secondary tabular-nums">
                            {formatTimestamp(entry.timestamp)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <ActionBadge action={entry.action} />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink tabular-nums">
                            {entry.incidentId || "None"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-ink">
                                {entry.actor === "PUBLIC_ANONYMOUS" ? "Public (Anonymous)" : entry.actor}
                              </span>
                              <RoleBadge role={entry.role} />
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink-secondary tabular-nums">
                            {entry.ip || "Not recorded"}
                          </td>
                          <td className="max-w-[300px] px-4 py-3 text-xs leading-relaxed text-ink-secondary">
                            <span className="line-clamp-2">{entry.details || "Not recorded"}</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setInspectedEntry(entry)}
                              className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                            >
                              <Eye size={14} aria-hidden="true" />
                              <span>Inspect</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label="Audit log pagination"
                  className="flex items-center justify-between border-t border-hairline bg-surface px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={safePage === 1}
                    className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[38px]"
                  >
                    <ChevronLeft size={15} aria-hidden="true" />
                    <span>Previous</span>
                  </button>
                  <span className="font-mono text-xs text-ink-secondary tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={safePage === totalPages}
                    className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[38px]"
                  >
                    <span>Next</span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>

        <AuditLogInspectorModal entry={inspectedEntry} onClose={() => setInspectedEntry(null)} />
      </main>
    </>
  );
}
