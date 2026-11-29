export const STATUS_BADGE_MAP = {
  Reported: "ng-badge-pending",
  "Under Review": "ng-badge-pending",
  Investigating: "ng-badge-active",
  Resolved: "ng-badge-verified",
  Closed: "ng-badge-neutral",
};

export const PRIORITY_BADGE_MAP = {
  LOW: "ng-badge-neutral",
  MEDIUM: "ng-badge-pending",
  HIGH: "ng-badge-danger",
  CRITICAL: "ng-badge-danger",
};

export const AUDIT_ACTION_BADGES = {
  VERIFY_FAIL: { label: "Tamper Detected", badgeClass: "ng-badge-danger" },
  VERIFY_PASS: { label: "Verified", badgeClass: "ng-badge-verified" },
  INGESTION: { label: "File Upload", badgeClass: "ng-badge-active" },
  VIEW: { label: "View", badgeClass: "ng-badge-neutral" },
  DOWNLOAD: { label: "Download", badgeClass: "ng-badge-neutral" },
  STATUS_CHANGE: { label: "Status Change", badgeClass: "ng-badge-pending" },
  CASE_ASSIGNMENT: { label: "Case Assignment", badgeClass: "ng-badge-active" },
  CUSTODY_TRANSFER: { label: "Custody Transfer", badgeClass: "ng-badge-pending" },
  NOTE_ADDED: { label: "Note Added", badgeClass: "ng-badge-neutral" },
  DOSSIER_EXPORT: { label: "PDF Export", badgeClass: "ng-badge-verified" },
};

export const AUDIT_ROLE_BADGES = {
  Admin: "ng-badge-pending",
  Investigator: "ng-badge-active",
  Client: "ng-badge-neutral",
};

export const formatPriorityLabel = (priority) => {
  if (!priority) return "";
  const lower = String(priority).toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};

export const formatFileSize = (sizeValue) => {
  const bytes = Number(sizeValue);
  if (!Number.isFinite(bytes) || bytes < 0) return "Size unavailable";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let size = bytes / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[unitIndex]}`;
};
