import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileText,
  Plus,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import AnalystHeader from "../../Components/navbar/AnalystHeader";
import { useAuth } from "../../context/AuthContext";
import axiosClient from "../../api/axiosClient";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { STATUS_BADGE_MAP, PRIORITY_BADGE_MAP, formatFileSize } from "../../utils/caseBadges";

const INCIDENT_STATUSES = ["Reported", "Under Review", "Investigating", "Resolved", "Closed"];
const CUSTODY_LOGS_PER_PAGE = 5;

const normalizeTrackingId = (value) => String(value || "").trim().toUpperCase().replace(/\s+/g, "");

const formatDisplayDate = (dateValue) => {
  if (!dateValue) return "Not recorded";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return dateValue;
  return date.toLocaleDateString("en-CA");
};

const formatLogTimestamp = (timestamp) => {
  if (!timestamp) return "Not recorded";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getEvidencePreviewKind = (file) => {
  const mimeType = String(file.mimeType || "").toLowerCase();
  const extension = String(file.originalFilename || "").split(".").pop()?.toLowerCase();
  if (mimeType.startsWith("image/") || ["png", "jpg", "jpeg"].includes(extension)) return "image";
  if (mimeType === "application/pdf" || extension === "pdf") return "pdf";
  if (
    mimeType.startsWith("text/") ||
    mimeType === "message/rfc822" ||
    ["txt", "csv", "log", "eml"].includes(extension)
  ) {
    return "text";
  }
  return "unsupported";
};

export default function AnalystCaseUpdate({ showHeader = true }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [caseId, setCaseId] = useState(searchParams.get("trackingId") || "");
  const [incident, setIncident] = useState(null);
  const [custodyLogs, setCustodyLogs] = useState([]);
  const [isNewestFirst, setIsNewestFirst] = useState(true);
  const [custodyLogPage, setCustodyLogPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState("");
  const [statusError, setStatusError] = useState("");

  const [noteDraft, setNoteDraft] = useState("");
  const [localNotes, setLocalNotes] = useState([]);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteError, setNoteError] = useState("");

  const [isExportingReport, setIsExportingReport] = useState(false);
  const [reportExportError, setReportExportError] = useState("");

  const [evidencePreview, setEvidencePreview] = useState(null);
  const [isVerifyingEvidence, setIsVerifyingEvidence] = useState(false);
  const [evidenceVerification, setEvidenceVerification] = useState({});
  const [evidenceVerificationResults, setEvidenceVerificationResults] = useState({});
  const [copiedHash, setCopiedHash] = useState("");
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const [previewingFileId, setPreviewingFileId] = useState("");
  const [downloadingFileId, setDownloadingFileId] = useState("");
  const [evidenceActionError, setEvidenceActionError] = useState("");
  const noteInputRef = useRef(null);
  const previewDialogRef = useRef(null);
  const lastLoadedTrackingIdRef = useRef("");

  const closeEvidencePreview = useCallback(() => setEvidencePreview(null), []);
  useDialogFocus(previewDialogRef, Boolean(evidencePreview), closeEvidencePreview);

  const refreshCaseById = useCallback(async (incidentObjectId) => {
    if (!incidentObjectId) return;
    try {
      const detailsResponse = await axiosClient.get(`/incidents/${incidentObjectId}`);
      const caseDetails = detailsResponse.data.incident;
      setIncident(caseDetails);
      setCustodyLogs(Array.isArray(detailsResponse.data.custodyLogs) ? detailsResponse.data.custodyLogs : []);
      setLocalNotes(Array.isArray(caseDetails.notes) ? caseDetails.notes : []);
    } catch {
      // Keep current state if background custody refresh fails.
    }
  }, []);

  const loadIncident = useCallback(
    async (trackingIdValue) => {
      const normalized = normalizeTrackingId(trackingIdValue);
      if (!normalized) {
        setIncident(null);
        setCustodyLogs([]);
        lastLoadedTrackingIdRef.current = "";
        setError("Enter a valid case ID (for example CASE-2026-00001).");
        return;
      }

      setIsLoading(true);
      setError("");
      setStatusFeedback("");
      setStatusError("");
      setReportExportError("");
      setEvidenceActionError("");

      try {
        const response = await axiosClient.get("/incidents", { params: { trackingId: normalized, limit: 1 } });
        const matches = response.data.incidents || [];
        const found = matches.find((item) => normalizeTrackingId(item.trackingId) === normalized);

        if (!found) {
          throw new Error("No accessible case matches that tracking ID.");
        }

        const detailsResponse = await axiosClient.get(`/incidents/${found._id}`);
        const caseDetails = detailsResponse.data.incident;
        lastLoadedTrackingIdRef.current = normalizeTrackingId(caseDetails.trackingId);
        setIncident(caseDetails);
        setCustodyLogs(Array.isArray(detailsResponse.data.custodyLogs) ? detailsResponse.data.custodyLogs : []);
        setLocalNotes(Array.isArray(caseDetails.notes) ? caseDetails.notes : []);
        setCustodyLogPage(1);
        setEvidenceVerification(
          Object.fromEntries(
            (caseDetails.evidenceFiles || [])
              .filter((file) => file?._id)
              .map((file) => [file._id, file.verificationStatus || "not-verified"])
          )
        );
        setEvidenceVerificationResults({});
        setCaseId(caseDetails.trackingId);
        setSearchParams((prev) => {
          if (prev.get("trackingId") === caseDetails.trackingId) return prev;
          const next = new URLSearchParams(prev);
          next.set("trackingId", caseDetails.trackingId);
          return next;
        }, { replace: true });
      } catch (requestError) {
        lastLoadedTrackingIdRef.current = "";
        setIncident(null);
        setCustodyLogs([]);
        setError(requestError.response?.data?.message || requestError.message || "Unable to load this case.");
      } finally {
        setIsLoading(false);
      }
    },
    [setSearchParams]
  );

  const trackingIdFromUrl = searchParams.get("trackingId") || "";

  useEffect(() => {
    const normalized = normalizeTrackingId(trackingIdFromUrl);
    if (normalized && normalized !== lastLoadedTrackingIdRef.current) {
      setCaseId(trackingIdFromUrl);
      loadIncident(trackingIdFromUrl);
    }
  }, [loadIncident, trackingIdFromUrl]);

  useEffect(() => () => {
    if (evidencePreview?.url) URL.revokeObjectURL(evidencePreview.url);
  }, [evidencePreview]);

  const orderedCustodyLogs = useMemo(
    () => (isNewestFirst ? [...custodyLogs].reverse() : custodyLogs),
    [custodyLogs, isNewestFirst]
  );
  const totalCustodyLogPages = Math.max(1, Math.ceil(orderedCustodyLogs.length / CUSTODY_LOGS_PER_PAGE));
  const visibleCustodyLogs = orderedCustodyLogs.slice(
    (custodyLogPage - 1) * CUSTODY_LOGS_PER_PAGE,
    custodyLogPage * CUSTODY_LOGS_PER_PAGE
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (isLoading) return;
    loadIncident(caseId);
  };

  const updateCaseStatus = async (status) => {
    if (!incident?._id || isUpdatingStatus || status === incident.status) return;

    setIsUpdatingStatus(true);
    setStatusError("");
    setStatusFeedback("");
    setReportExportError("");
    try {
      const response = await axiosClient.patch(`/incidents/${incident._id}/status`, { status });
      setIncident((current) => (current ? { ...current, status: response.data.incident.status } : current));
      setStatusFeedback(`Status updated to ${response.data.incident.status}.`);
      await refreshCaseById(incident._id);
    } catch (requestError) {
      setStatusError(requestError.response?.data?.message || "Unable to update case status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const previewEvidenceFile = async (file) => {
    if (!file._id || previewingFileId) return;
    setPreviewingFileId(file._id);
    setEvidenceActionError("");
    try {
      const response = await axiosClient.get(`/evidence/${file._id}/download`, {
        params: { disposition: "inline" },
        responseType: "blob",
      });
      const kind = getEvidencePreviewKind(file);
      const preview =
        kind === "text"
          ? { file, kind, text: await response.data.text() }
          : { file, kind, url: URL.createObjectURL(response.data) };
      setEvidencePreview(preview);
      await refreshCaseById(incident._id);
    } catch {
      setEvidenceActionError(`Unable to preview ${file.originalFilename || "this file"}.`);
    } finally {
      setPreviewingFileId("");
    }
  };

  const downloadEvidenceFile = async (file) => {
    if (!file._id || downloadingFileId) return;
    setDownloadingFileId(file._id);
    setEvidenceActionError("");
    try {
      const response = await axiosClient.get(`/evidence/${file._id}/download`, { responseType: "blob" });
      const downloadUrl = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = file.originalFilename || "evidence-file";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      await refreshCaseById(incident._id);
    } catch {
      setEvidenceActionError(`Unable to download ${file.originalFilename || "this file"}.`);
    } finally {
      setDownloadingFileId("");
    }
  };

  const verifyEvidenceFiles = async () => {
    const files = incident?.evidenceFiles || [];
    if (!files.length || isVerifyingEvidence) return;

    setIsVerifyingEvidence(true);
    setEvidenceActionError("");
    setEvidenceVerification((current) => ({
      ...current,
      ...Object.fromEntries(files.filter((file) => file._id).map((file) => [file._id, "verifying"])),
    }));
    setEvidenceVerificationResults({});

    const results = await Promise.all(
      files.map(async (file) => {
        if (!file._id) return [file._id, { verificationStatus: "error", errorMessage: "Evidence record ID is missing." }];
        try {
          const response = await axiosClient.post(`/evidence/${file._id}/verify`);
          const verificationStatus = response.data.verificationStatus || (response.data.match ? "verified" : "mismatch");
          return [file._id, { ...response.data, verificationStatus }];
        } catch (requestError) {
          return [
            file._id,
            {
              verificationStatus: requestError.response?.data?.verificationStatus || "error",
              verifiedAt: requestError.response?.data?.verifiedAt || new Date().toISOString(),
              errorMessage: requestError.response?.data?.message || "Unable to verify this evidence file.",
            },
          ];
        }
      })
    );

    const verificationResults = Object.fromEntries(results);
    const savedVerificationMap = Object.fromEntries(results.map(([id, result]) => [id, result.verificationStatus]));
    setEvidenceVerificationResults(verificationResults);
    setEvidenceVerification((current) => ({ ...current, ...savedVerificationMap }));
    setIsVerifyingEvidence(false);
    await refreshCaseById(incident._id);
  };

  const copyEvidenceHash = async (hash, label) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      setCopyAnnouncement(`${label} hash copied.`);
      window.setTimeout(() => {
        setCopiedHash("");
        setCopyAnnouncement("");
      }, 1600);
    } catch {
      setEvidenceActionError(`Unable to copy the ${label} hash.`);
    }
  };

  const addInternalNote = async (event) => {
    event.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed || !incident?._id || isSavingNote) return;

    setIsSavingNote(true);
    setNoteError("");
    try {
      const response = await axiosClient.post(`/incidents/${incident._id}/notes`, { text: trimmed });
      const savedNotes = Array.isArray(response.data.notes) ? response.data.notes : [];
      setLocalNotes(savedNotes);
      setIncident((current) => (current ? { ...current, notes: savedNotes } : current));
      setNoteDraft("");
      await refreshCaseById(incident._id);
    } catch (requestError) {
      setNoteError(requestError.response?.data?.message || "Unable to save this note.");
    } finally {
      setIsSavingNote(false);
    }
  };

  const exportIncidentReport = async () => {
    if (!incident?._id || isExportingReport) return;
    if (!["Resolved", "Closed"].includes(incident.status)) {
      setReportExportError("PDF export is available only when the case status is Resolved or Closed.");
      return;
    }

    setIsExportingReport(true);
    setReportExportError("");
    try {
      const response = await axiosClient.get(`/incidents/${incident._id}/dossier`, { responseType: "blob" });
      const downloadUrl = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `NewGuard-Case-Report-${incident.trackingId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      await refreshCaseById(incident._id);
    } catch (requestError) {
      let message = requestError.response?.data?.message || "";
      if (!message && requestError.response?.data instanceof Blob) {
        try {
          const parsed = JSON.parse(await requestError.response.data.text());
          message = parsed?.message || "";
        } catch {
          message = "";
        }
      }
      setReportExportError(message || "Unable to export PDF report.");
    } finally {
      setIsExportingReport(false);
    }
  };

  const canExportDossier = incident && ["Resolved", "Closed"].includes(incident.status);
  const dashboardPath = user?.role === "ADMIN" ? "/admin" : "/analyst";

  return (
    <>
      {showHeader && <AnalystHeader />}

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-8">
        <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 md:flex-row md:items-end">
          <div>
            <button
              type="button"
              onClick={() => navigate(dashboardPath)}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-forensic hover:text-forensic-hover hover:underline"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to Cases</span>
            </button>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
              Case Details
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-end" noValidate>
            <div>
              <label htmlFor="case-id-input" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Find Case by Tracking ID
              </label>
              <input
                id="case-id-input"
                type="text"
                value={caseId}
                onChange={(event) => setCaseId(event.target.value)}
                placeholder="CASE-2026-00001"
                className="ng-input min-w-[210px] font-mono uppercase"
              />
            </div>
            <button type="submit" disabled={isLoading} className="ng-btn-primary sm:shrink-0">
              <Search size={15} aria-hidden="true" />
              <span>{isLoading ? "Loading..." : "Load Case"}</span>
            </button>
          </form>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-panel border border-status-danger-border bg-status-danger-bg p-4 text-sm leading-5 text-status-danger-fg"
          >
            <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
              <AlertCircle size={18} />
            </span>
            <span>{error}</span>
          </div>
        )}

        {isLoading && (
          <div role="status" className="ng-panel mt-6 p-10 text-center text-sm text-ink-secondary">
            Loading case details...
          </div>
        )}

        {!incident && !isLoading && !error && (
          <div className="ng-panel-muted mt-6 p-8 text-center">
            <p className="text-sm font-semibold text-ink">No case loaded</p>
            <p className="mt-1 text-sm text-ink-muted">
              Select Open on a case from the list, or enter a tracking ID above.
            </p>
          </div>
        )}

        {incident && !isLoading && (
          <div className="mt-6 space-y-6">
            <section aria-label="Case header" className="ng-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="rounded-input border border-hairline-strong bg-muted-surface px-2.5 py-1 font-mono text-sm font-semibold text-ink tabular-nums">
                    {incident.trackingId}
                  </code>
                  <span className="ng-badge ng-badge-neutral">
                    {incident.categoryDetails ? `${incident.category} (${incident.categoryDetails})` : incident.category}
                  </span>
                  <span className={`ng-badge ${PRIORITY_BADGE_MAP[incident.priority] || "ng-badge-neutral"}`}>
                    Priority: {incident.priority}
                  </span>
                </div>
                <span className={`ng-badge ${STATUS_BADGE_MAP[incident.status] || "ng-badge-neutral"}`}>
                  Status: {incident.status}
                </span>
              </div>

              <h2 className="mt-3 text-xl font-semibold text-ink sm:text-2xl">{incident.title}</h2>

              <dl className="mt-4 grid gap-4 border-t border-hairline pt-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Complainant</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">{incident.complainantName || "Anonymous"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Contact Details</dt>
                  <dd className="mt-1 break-all text-sm font-medium text-ink">
                    {incident.complainantContact || incident.complainantEmail || "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Incident Date</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                    {formatDisplayDate(incident.incidentDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Date Filed</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                    {formatDisplayDate(incident.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Platform / Channel</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {incident.platformDetails ? `${incident.platform} (${incident.platformDetails})` : incident.platform || "Web"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Estimated Loss</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                    PHP {Number(incident.estimatedLoss || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Assigned Investigator</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {incident.assignedTo?.name
                      ? `${incident.assignedTo.name} (${incident.assignedTo.email})`
                      : "Unassigned"}
                  </dd>
                </div>
              </dl>
            </section>

            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 space-y-6 lg:col-span-8">
                <section aria-labelledby="narrative-heading" className="ng-panel p-5 sm:p-6">
                  <h3 id="narrative-heading" className="text-base font-semibold text-ink">
                    Incident Narrative &amp; Suspect Identifiers
                  </h3>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
                    {incident.narrative || "No narrative recorded."}
                  </p>
                  <div className="mt-4 border-t border-hairline pt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      Suspect Identifiers
                    </h4>
                    <p className="mt-1 break-words font-mono text-sm text-ink">
                      {incident.suspectIdentifiers || "None recorded"}
                    </p>
                  </div>
                </section>

                <section aria-labelledby="evidence-heading" className="ng-panel p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-4 sm:flex-row sm:items-start">
                    <div>
                      <h3 id="evidence-heading" className="text-base font-semibold text-ink">
                        Evidence Files ({incident.evidenceFiles?.length || 0})
                      </h3>
                      <p className="mt-1 text-sm text-ink-secondary">
                        Recalculate SHA-256 and MD5 checksums to confirm stored files match their originals.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={verifyEvidenceFiles}
                      disabled={!incident.evidenceFiles?.length || isVerifyingEvidence}
                      className="ng-btn-primary shrink-0"
                    >
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span>{isVerifyingEvidence ? "Verifying..." : "Verify Files"}</span>
                    </button>
                  </div>

                  <span role="status" aria-live="polite" className="sr-only">
                    {copyAnnouncement}
                  </span>

                  {evidenceActionError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-panel border border-status-danger-border bg-status-danger-bg px-3.5 py-2.5 text-sm text-status-danger-fg"
                    >
                      {evidenceActionError}
                    </div>
                  )}

                  {incident.evidenceFiles?.length ? (
                    <ul className="mt-4 space-y-4">
                      {incident.evidenceFiles.map((file, index) => {
                        const verification = evidenceVerification[file._id] || file.verificationStatus || "not-verified";
                        const verificationBadgeClass =
                          verification === "verified"
                            ? "ng-badge-verified"
                            : verification === "mismatch" || verification === "error"
                              ? "ng-badge-danger"
                              : verification === "verifying"
                                ? "ng-badge-active"
                                : "ng-badge-neutral";
                        const verificationLabel = {
                          "not-verified": "Not Verified",
                          verifying: "Verifying...",
                          verified: "Integrity Verified",
                          mismatch: "Tampering Detected",
                          error: "Verification Error",
                        }[verification] || "Not Verified";

                        const liveResult = evidenceVerificationResults[file._id];
                        const previewKind = getEvidencePreviewKind(file);

                        return (
                          <li
                            key={file._id || file.originalFilename || index}
                            className="rounded-panel border border-hairline-strong bg-canvas p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex min-w-0 items-start gap-2.5">
                                <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                                  <FileText size={18} className="text-forensic" />
                                </span>
                                <div className="min-w-0">
                                  <p className="break-all text-sm font-semibold leading-5 text-ink">
                                    {file.originalFilename || "Unnamed file"}
                                  </p>
                                  <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                                    {formatFileSize(file.fileSize)} | {file.mimeType || "application/octet-stream"}
                                  </p>
                                  <div className="mt-2">
                                    <span className={`ng-badge ${verificationBadgeClass}`} role="status">
                                      {verification === "verified" && <CheckCircle2 size={13} aria-hidden="true" />}
                                      {(verification === "mismatch" || verification === "error") && (
                                        <XCircle size={13} aria-hidden="true" />
                                      )}
                                      <span>{verificationLabel}</span>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => previewEvidenceFile(file)}
                                  disabled={previewKind === "unsupported" || Boolean(previewingFileId)}
                                  title={
                                    previewKind === "unsupported"
                                      ? "Preview is not supported for this file format"
                                      : "Preview file"
                                  }
                                  className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                                >
                                  <Eye size={14} aria-hidden="true" />
                                  <span>{previewingFileId === file._id ? "Opening..." : "Preview"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => downloadEvidenceFile(file)}
                                  disabled={Boolean(downloadingFileId)}
                                  className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                                >
                                  <Download size={14} aria-hidden="true" />
                                  <span>{downloadingFileId === file._id ? "Downloading..." : "Download"}</span>
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 space-y-2 rounded-input border border-hairline bg-surface p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <span className="block text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-muted">
                                    Original SHA-256
                                  </span>
                                  <code className="mt-0.5 block break-all font-mono text-xs text-ink">
                                    {file.sha256Hash || "Unavailable"}
                                  </code>
                                </div>
                                {file.sha256Hash && (
                                  <button
                                    type="button"
                                    onClick={() => copyEvidenceHash(file.sha256Hash, "SHA-256")}
                                    className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                                  >
                                    {copiedHash === file.sha256Hash ? (
                                      <Check size={13} aria-hidden="true" className="text-status-verified-fg" />
                                    ) : (
                                      <Copy size={13} aria-hidden="true" />
                                    )}
                                    <span>{copiedHash === file.sha256Hash ? "Copied" : "Copy"}</span>
                                  </button>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2">
                                <div className="min-w-0 flex-1">
                                  <span className="block text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-muted">
                                    Original MD5
                                  </span>
                                  <code className="mt-0.5 block break-all font-mono text-xs text-ink-secondary">
                                    {file.md5Hash || "Unavailable"}
                                  </code>
                                </div>
                                {file.md5Hash && (
                                  <button
                                    type="button"
                                    onClick={() => copyEvidenceHash(file.md5Hash, "MD5")}
                                    className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                                  >
                                    {copiedHash === file.md5Hash ? (
                                      <Check size={13} aria-hidden="true" className="text-status-verified-fg" />
                                    ) : (
                                      <Copy size={13} aria-hidden="true" />
                                    )}
                                    <span>{copiedHash === file.md5Hash ? "Copied" : "Copy"}</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {liveResult && (() => {
                              const isClean = liveResult.verificationStatus === "verified";
                              const bannerTitle = isClean
                                ? "Verified: File Matches Original"
                                : liveResult.verificationStatus === "mismatch"
                                  ? "Tampering Detected: SHA-256 Hash Mismatch"
                                  : "Verification Failed: Stored File Unavailable";

                              return (
                                <div
                                  role="status"
                                  className={`mt-3 rounded-panel border p-3.5 text-sm ${
                                    isClean
                                      ? "border-status-verified-border bg-status-verified-bg text-status-verified-fg"
                                      : "border-status-danger-border bg-status-danger-bg text-status-danger-fg"
                                  }`}
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="flex items-start gap-2 font-semibold leading-5">
                                      <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                                        {isClean ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
                                      </span>
                                      <span>{bannerTitle}</span>
                                    </div>
                                    {liveResult.verifiedAt && (
                                      <span className="font-mono text-xs tabular-nums">
                                        {formatLogTimestamp(liveResult.verifiedAt)}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1.5 text-xs leading-relaxed">
                                    {liveResult.errorMessage ||
                                      (isClean
                                        ? "Current SHA-256 matches the original hash recorded when this file was uploaded."
                                        : "Current SHA-256 does not match the original hash. This file may have been altered.")}
                                  </p>
                                  {liveResult.currentHash && (
                                    <code className="mt-2 block break-all rounded-input border border-hairline bg-surface px-2.5 py-1.5 font-mono text-xs text-ink">
                                      Recalculated SHA-256: {liveResult.currentHash}
                                    </code>
                                  )}
                                </div>
                              );
                            })()}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="mt-4 rounded-panel border border-hairline bg-canvas p-6 text-center text-sm text-ink-secondary">
                      No evidence files are attached to this case.
                    </div>
                  )}
                </section>

                <section aria-labelledby="custody-heading" className="ng-panel p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
                    <div>
                      <h3 id="custody-heading" className="text-base font-semibold text-ink">
                        Chain of Custody
                      </h3>
                      <p className="mt-1 text-sm text-ink-secondary">
                        Recorded history of uploads, views, downloads, integrity checks, status updates, and exports.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-input border border-hairline-strong bg-muted-surface px-2.5 py-1 font-mono text-xs font-semibold text-ink tabular-nums">
                        {custodyLogs.length} {custodyLogs.length === 1 ? "record" : "records"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewestFirst((current) => !current);
                          setCustodyLogPage(1);
                        }}
                        aria-pressed={isNewestFirst}
                        className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                      >
                        Order: {isNewestFirst ? "Newest First" : "Oldest First"}
                      </button>
                    </div>
                  </div>

                  {visibleCustodyLogs.length > 0 ? (
                    <>
                      <ol className="mt-4 space-y-3">
                        {visibleCustodyLogs.map((log) => {
                          const isFail = log.action === "VERIFY_FAIL";
                          const isPass = log.action === "VERIFY_PASS";
                          return (
                            <li
                              key={log._id}
                              className={`rounded-panel border p-3.5 ${
                                isFail
                                  ? "border-status-danger-border bg-status-danger-bg/70"
                                  : "border-hairline bg-canvas"
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`ng-badge ${
                                    isFail
                                      ? "ng-badge-danger"
                                      : isPass
                                        ? "ng-badge-verified"
                                        : "ng-badge-neutral"
                                  }`}
                                >
                                  {String(log.action || "ACTIVITY").replace(/_/g, " ")}
                                </span>
                                <time
                                  dateTime={log.timestamp}
                                  className="font-mono text-xs text-ink-muted tabular-nums"
                                >
                                  {formatLogTimestamp(log.timestamp)}
                                </time>
                              </div>
                              <p className="mt-2 text-sm text-ink">{log.details || "No details recorded."}</p>
                              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                                <span>Actor: {log.performedBy?.name || log.performedBy?.email || "Public / System"}</span>
                                {log.evidenceFileId?.originalFilename && (
                                  <span>File: {log.evidenceFileId.originalFilename}</span>
                                )}
                                {log.ipAddress && <span className="font-mono">IP: {log.ipAddress}</span>}
                              </div>
                              {log.calculatedHash && (
                                <code className="mt-2 block break-all rounded-input border border-hairline bg-surface px-2.5 py-1 font-mono text-xs text-ink-secondary">
                                  SHA-256: {log.calculatedHash}
                                </code>
                              )}
                            </li>
                          );
                        })}
                      </ol>

                      {totalCustodyLogPages > 1 && (
                        <nav
                          aria-label="Chain of custody pagination"
                          className="mt-4 flex items-center justify-between border-t border-hairline pt-4"
                        >
                          <button
                            type="button"
                            onClick={() => setCustodyLogPage((page) => Math.max(1, page - 1))}
                            disabled={custodyLogPage === 1}
                            className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[38px]"
                          >
                            <ChevronLeft size={15} aria-hidden="true" />
                            <span>Previous</span>
                          </button>
                          <span className="font-mono text-xs text-ink-secondary tabular-nums">
                            Page {custodyLogPage} of {totalCustodyLogPages}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCustodyLogPage((page) => Math.min(totalCustodyLogPages, page + 1))}
                            disabled={custodyLogPage === totalCustodyLogPages}
                            className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[38px]"
                          >
                            <span>Next</span>
                            <ChevronRight size={15} aria-hidden="true" />
                          </button>
                        </nav>
                      )}
                    </>
                  ) : (
                    <p className="mt-4 text-sm text-ink-secondary">
                      No chain-of-custody records have been logged for this case yet.
                    </p>
                  )}
                </section>
              </div>

              <aside className="space-y-6 lg:sticky lg:top-[76px] lg:col-span-4">
                <section aria-labelledby="status-control-heading" className="ng-panel p-5">
                  <h3 id="status-control-heading" className="text-base font-semibold text-ink">
                    Case Status
                  </h3>
                  <div className="mt-3 flex items-center justify-between rounded-input border border-hairline bg-canvas px-3 py-2 text-sm">
                    <span className="text-ink-secondary">Current Stage</span>
                    <span className={`ng-badge ${STATUS_BADGE_MAP[incident.status] || "ng-badge-neutral"}`}>
                      {incident.status}
                    </span>
                  </div>

                  <div className="mt-4">
                    <label htmlFor="case-status-select" className="mb-1.5 block text-sm font-medium text-ink">
                      Update Status
                    </label>
                    <select
                      id="case-status-select"
                      value={incident.status}
                      onChange={(event) => updateCaseStatus(event.target.value)}
                      disabled={isUpdatingStatus}
                      className="ng-input"
                    >
                      {INCIDENT_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>

                  {statusFeedback && (
                    <p role="status" className="mt-2.5 text-xs font-medium text-status-verified-fg">
                      {statusFeedback}
                    </p>
                  )}
                  {statusError && (
                    <p role="alert" className="mt-2.5 text-xs font-medium text-status-danger-fg">
                      {statusError}
                    </p>
                  )}
                </section>

                <section aria-labelledby="notes-heading" className="ng-panel p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 id="notes-heading" className="text-base font-semibold text-ink">
                      Case Notes ({localNotes.length})
                    </h3>
                    <span className="text-xs font-medium text-ink-muted">Visible on status page</span>
                  </div>

                  <form onSubmit={addInternalNote} className="mt-3 space-y-2.5">
                    <label htmlFor="case-note-input" className="block text-sm font-medium text-ink">
                      Public Case Update
                    </label>
                    <textarea
                      ref={noteInputRef}
                      id="case-note-input"
                      rows={3}
                      value={noteDraft}
                      onChange={(event) => setNoteDraft(event.target.value)}
                      placeholder="Write a case update visible on the status page..."
                      className="ng-input min-h-[88px] py-2"
                    />
                    <button
                      type="submit"
                      disabled={isSavingNote || !noteDraft.trim()}
                      className="ng-btn-primary w-full"
                    >
                      <Plus size={15} aria-hidden="true" />
                      <span>{isSavingNote ? "Saving Note..." : "Add Note"}</span>
                    </button>
                    {noteError && (
                      <p role="alert" className="text-xs font-medium text-status-danger-fg">
                        {noteError}
                      </p>
                    )}
                  </form>

                  <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto border-t border-hairline pt-4">
                    {localNotes.length > 0 ? (
                      [...localNotes].reverse().map((note, index) => (
                        <article
                          key={note._id || `${note.author}-${index}`}
                          className="rounded-input border border-hairline bg-canvas p-3"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                            <strong className="font-semibold text-ink">{note.author}</strong>
                            <span className="font-mono tabular-nums">{formatDisplayDate(note.date)}</span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink-secondary">
                            {note.text}
                          </p>
                        </article>
                      ))
                    ) : (
                      <p className="text-sm text-ink-muted">No notes recorded for this case yet.</p>
                    )}
                  </div>
                </section>

                <section aria-labelledby="dossier-heading" className="ng-panel-muted p-5">
                  <h3 id="dossier-heading" className="text-base font-semibold text-ink">
                    Case Report (PDF)
                  </h3>
                  <p className="mt-1 text-sm text-ink-muted">
                    {canExportDossier
                      ? "Download a PDF summary with case details, file hashes, notes, and chain-of-custody records."
                      : "Change status to Resolved or Closed to export a PDF report."}
                  </p>
                  {reportExportError && (
                    <p role="alert" className="mt-2.5 text-xs font-medium text-status-danger-fg">
                      {reportExportError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={exportIncidentReport}
                    disabled={isExportingReport || !canExportDossier}
                    className="ng-btn-primary mt-4 w-full"
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>{isExportingReport ? "Generating PDF..." : "Export PDF Report"}</span>
                  </button>
                </section>
              </aside>
            </div>
          </div>
        )}
      </main>

      {evidencePreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-authority/60 p-4"
          onClick={closeEvidencePreview}
        >
          <section
            ref={previewDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={`Preview of ${evidencePreview.file.originalFilename || "evidence file"}`}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-modal border border-hairline-strong bg-surface"
          >
            <header className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-3.5">
              <strong className="truncate text-sm font-semibold text-ink">
                {evidencePreview.file.originalFilename || "Evidence preview"}
              </strong>
              <button
                type="button"
                onClick={closeEvidencePreview}
                aria-label="Close evidence preview"
                className="ng-btn-secondary min-h-[44px] min-w-[44px] p-2"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>
            <div className="flex-1 overflow-auto bg-canvas p-4">
              {evidencePreview.kind === "image" && (
                <img
                  src={evidencePreview.url}
                  alt={evidencePreview.file.originalFilename || "Evidence preview"}
                  className="mx-auto max-h-[72vh] w-auto rounded-input border border-hairline object-contain"
                />
              )}
              {evidencePreview.kind === "pdf" && (
                <iframe
                  src={evidencePreview.url}
                  sandbox=""
                  title={`Preview of ${evidencePreview.file.originalFilename}`}
                  className="h-[72vh] w-full rounded-input border border-hairline bg-surface"
                />
              )}
              {evidencePreview.kind === "text" && (
                <pre className="whitespace-pre-wrap break-words rounded-input border border-hairline bg-surface p-4 font-mono text-xs leading-relaxed text-ink">
                  {evidencePreview.text}
                </pre>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
