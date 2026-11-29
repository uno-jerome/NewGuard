import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Check, CheckCircle2, Copy, Eye, FileText, ShieldCheck, Upload, X } from "lucide-react";
import ClientHeader from "../../Components/navbar/ClientHeader";
import axiosClient from "../../api/axiosClient";
import { useDialogFocus } from "../../hooks/useDialogFocus";
import { formatFileSize } from "../../utils/caseBadges";

const INCIDENT_CATEGORIES = [
  { value: "Phishing", label: "Phishing (Fake Email or Website Link)" },
  { value: "Smishing / Vishing", label: "Text or Call Scam (Smishing / Vishing)" },
  { value: "Financial Fraud", label: "Financial or Payment Fraud" },
  { value: "Extortion", label: "Online Extortion or Blackmail" },
  { value: "Identity Theft", label: "Identity Theft" },
  { value: "Account Takeover", label: "Hacked Account (Account Takeover)" },
  { value: "Business Email Compromise", label: "Work Email Scam (Business Email Compromise)" },
  { value: "Ransomware", label: "Ransomware (Locked Files)" },
  { value: "Malware / Spyware", label: "Virus, Malware, or Spyware" },
  { value: "Credential Stuffing", label: "Stolen Password Login (Credential Stuffing)" },
  { value: "Data Breach", label: "Data Breach or Leaked Records" },
  { value: "Online Harassment / Cyberbullying", label: "Online Harassment / Cyberbullying" },
  { value: "Impersonation / Fake Profiles", label: "Impersonation / Fake Profiles" },
  { value: "Crypto Scam", label: "Cryptocurrency Scam" },
  { value: "Social Engineering", label: "Deceptive Manipulation (Social Engineering)" },
  { value: "Unauthorized Access", label: "Unauthorized Access" },
  { value: "Other", label: "Other" },
];

const PLATFORM_OPTIONS = [
  "Email",
  "SMS",
  "Phone Call",
  "Social Media",
  "Messaging App",
  "Banking / Payment App",
  "Online Shopping Platform",
  "Gaming Platform",
  "Work / Collaboration Platform",
  "Website / Web Portal",
  "Mobile App",
  "Crypto Exchange / Wallet",
  "Other",
];

const SUPPORTED_EXTENSIONS = ["png", "jpg", "jpeg", "pdf", "docx", "pcap", "eml", "txt", "csv", "log", "zip"];
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
const MAX_FILE_COUNT = 10;

const getTodayIso = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getFileExtension = (file) => file.name.split(".").pop()?.toLowerCase() || "";
const getFileKey = (file) => `${file.name}-${file.size}-${file.lastModified}`;

const isPreviewableFile = (file) =>
  file.type.startsWith("image/") ||
  file.type === "application/pdf" ||
  ["txt", "csv", "log", "eml"].includes(getFileExtension(file));

export default function IncidentReport() {
  const navigate = useNavigate();
  const todayIso = getTodayIso();

  const [title, setTitle] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categoryDetails, setCategoryDetails] = useState("");
  const [incidentDate, setIncidentDate] = useState("");
  const [selectedPlatform, setSelectedPlatform] = useState("");
  const [platformDetails, setPlatformDetails] = useState("");
  const [estimatedLoss, setEstimatedLoss] = useState("");
  const [suspectIdentifiers, setSuspectIdentifiers] = useState("");
  const [narrative, setNarrative] = useState("");
  const [complainantName, setComplainantName] = useState("");
  const [complainantContact, setComplainantContact] = useState("");

  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [evidenceError, setEvidenceError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isSuccessDialogOpen, setIsSuccessDialogOpen] = useState(false);
  const [trackingId, setTrackingId] = useState("");
  const [copyFeedback, setCopyFeedback] = useState({ ok: false, message: "" });

  const [previewFile, setPreviewFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewText, setPreviewText] = useState("");

  const evidenceInputRef = useRef(null);
  const chooseFilesButtonRef = useRef(null);
  const formRef = useRef(null);
  const successDialogRef = useRef(null);
  const previewDialogRef = useRef(null);

  const closeSuccessDialog = useCallback(() => setIsSuccessDialogOpen(false), []);
  const closePreviewDialog = useCallback(() => setPreviewFile(null), []);

  useDialogFocus(successDialogRef, isSuccessDialogOpen, closeSuccessDialog);
  useDialogFocus(previewDialogRef, Boolean(previewFile), closePreviewDialog);

  useEffect(() => {
    if (!previewFile) {
      setPreviewUrl("");
      setPreviewText("");
      return undefined;
    }
    if (["txt", "csv", "log", "eml"].includes(getFileExtension(previewFile))) {
      let cancelled = false;
      setPreviewUrl("");
      previewFile.text().then((content) => {
        if (!cancelled) setPreviewText(content);
      }).catch(() => {
        if (!cancelled) setPreviewText("Unable to read text preview.");
      });
      return () => { cancelled = true; };
    }
    setPreviewText("");
    const objectUrl = URL.createObjectURL(previewFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [previewFile]);

  const clearError = (name) => {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const addSelectedFiles = (incoming) => {
    const selectedFiles = Array.from(incoming || []);
    if (!selectedFiles.length) return;

    const unsupported = selectedFiles.find((file) => !SUPPORTED_EXTENSIONS.includes(getFileExtension(file)));
    if (unsupported) {
      setEvidenceError(`${unsupported.name} is not an accepted file format.`);
      return;
    }

    const oversized = selectedFiles.find((file) => file.size > MAX_FILE_SIZE_BYTES);
    if (oversized) {
      setEvidenceError(`${oversized.name} exceeds the 50 MB per-file limit.`);
      return;
    }

    const existingKeys = new Set(evidenceFiles.map(getFileKey));
    const uniqueIncoming = selectedFiles.filter((file) => {
      const key = getFileKey(file);
      if (existingKeys.has(key)) return false;
      existingKeys.add(key);
      return true;
    });

    if (uniqueIncoming.length === 0) {
      setEvidenceError("Selected file is already attached.");
      return;
    }

    if (evidenceFiles.length + uniqueIncoming.length > MAX_FILE_COUNT) {
      setEvidenceError(`You can attach up to ${MAX_FILE_COUNT} files per report.`);
      return;
    }

    setEvidenceFiles((prev) => [...prev, ...uniqueIncoming]);
    setEvidenceError("");
    clearError("evidence");
  };

  const handleEvidenceSelection = (event) => {
    addSelectedFiles(event.target.files);
    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    addSelectedFiles(event.dataTransfer.files);
  };

  const removeEvidenceFile = (fileToRemove) => {
    setEvidenceFiles((files) => files.filter((file) => file !== fileToRemove));
    if (previewFile === fileToRemove) setPreviewFile(null);
  };

  const validateForm = () => {
    const errors = {};
    if (!title.trim()) errors.title = "Enter a short title for your report.";
    if (!selectedCategory) errors.category = "Select the type of incident.";
    if (selectedCategory === "Other" && !categoryDetails.trim()) {
      errors.categoryDetails = "Describe the type of incident.";
    }
    if (!incidentDate) {
      errors.incidentDate = "Select the date the incident happened.";
    } else if (incidentDate > todayIso) {
      errors.incidentDate = "Incident date cannot be later than today.";
    }
    if (!selectedPlatform) errors.platform = "Select where the incident happened.";
    if (selectedPlatform === "Other" && !platformDetails.trim()) {
      errors.platformDetails = "Specify the app, website, or channel.";
    }
    if (estimatedLoss === "" || Number.isNaN(Number(estimatedLoss)) || Number(estimatedLoss) < 0) {
      errors.estimatedLoss = "Enter how much money was lost (enter 0 if none).";
    }
    if (!suspectIdentifiers.trim()) {
      errors.suspectIdentifiers = "Enter any suspect account or contact details, or write Unknown if you do not have them.";
    }
    if (!narrative.trim()) {
      errors.narrative = "Describe what happened so investigators can review your report.";
    }
    if (evidenceFiles.length === 0) {
      errors.evidence = "Attach at least one supporting file (such as a screenshot, receipt, or email).";
    }
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    const errors = validateForm();
    setFieldErrors(errors);

    const errorKeys = Object.keys(errors);
    if (errorKeys.length > 0) {
      if (errorKeys[0] === "evidence") {
        chooseFilesButtonRef.current?.focus();
      } else {
        const firstInvalid = formRef.current?.querySelector(`[name="${errorKeys[0]}"], #field-${errorKeys[0]}`);
        firstInvalid?.focus();
      }
      return;
    }

    const formData = new FormData();
    formData.set("title", title.trim());
    formData.set("category", selectedCategory);
    if (selectedCategory === "Other") formData.set("categoryDetails", categoryDetails.trim());
    formData.set("incidentDate", incidentDate);
    formData.set("platform", selectedPlatform);
    if (selectedPlatform === "Other") formData.set("platformDetails", platformDetails.trim());
    formData.set("estimatedLoss", estimatedLoss);
    formData.set("suspectIdentifiers", suspectIdentifiers.trim());
    formData.set("narrative", narrative.trim());
    if (complainantName.trim()) formData.set("complainantName", complainantName.trim());
    if (complainantContact.trim()) formData.set("complainantContact", complainantContact.trim());
    evidenceFiles.forEach((file) => formData.append("files", file));

    setIsSubmitting(true);
    try {
      const response = await axiosClient.post("/incidents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setTrackingId(response.data.trackingId);
      setCopyFeedback({ ok: false, message: "" });
      setIsSuccessDialogOpen(true);
    } catch (error) {
      setSubmitError(error.response?.data?.message || "Unable to submit the report. Please review your entries and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyTrackingId = async () => {
    try {
      await navigator.clipboard.writeText(trackingId);
      setCopyFeedback({ ok: true, message: "Tracking code copied." });
    } catch {
      setCopyFeedback({ ok: false, message: "Copy unavailable. Select and copy the tracking code manually." });
    }
  };

  const errorCount = Object.keys(fieldErrors).length;

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <ClientHeader />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <header className="mb-6 border-b border-hairline pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Report an Incident
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
            Tell us what happened and attach screenshots, receipts, or other supporting files. Each uploaded
            file is automatically locked with a digital fingerprint so it cannot be altered.
            Fields marked with <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span> are required.
          </p>
        </header>

        {errorCount > 0 && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 rounded-panel border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm leading-5 text-status-danger-fg"
          >
            <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
              <AlertCircle size={17} />
            </span>
            <p className="font-semibold">
              {errorCount} required {errorCount === 1 ? "field needs" : "fields need"} attention before submission.
            </p>
          </div>
        )}

        <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
          <fieldset className="ng-panel p-5 sm:p-6">
            <legend className="sr-only">1. What Happened</legend>
            <h2 aria-hidden="true" className="text-base font-semibold text-ink">
              1. What Happened
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="field-title" className="mb-1.5 block text-sm font-medium text-ink">
                  Short Summary <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                </label>
                <input
                  id="field-title"
                  name="title"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearError("title");
                  }}
                  placeholder="e.g., Fake GCash payment request or hacked social media account"
                  required
                  aria-invalid={Boolean(fieldErrors.title)}
                  aria-describedby={fieldErrors.title ? "error-title" : undefined}
                  className="ng-input"
                />
                {fieldErrors.title && (
                  <p id="error-title" role="alert" className="mt-1 text-sm text-status-danger-fg">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="field-category" className="mb-1.5 block text-sm font-medium text-ink">
                    Type of Incident <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="field-category"
                    name="category"
                    value={selectedCategory}
                    onChange={(event) => {
                      setSelectedCategory(event.target.value);
                      clearError("category");
                    }}
                    required
                    aria-invalid={Boolean(fieldErrors.category)}
                    aria-describedby={fieldErrors.category ? "error-category" : undefined}
                    className="ng-input"
                  >
                    <option value="" disabled>Select type of incident</option>
                    {INCIDENT_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>{cat.label}</option>
                    ))}
                  </select>
                  {fieldErrors.category && (
                    <p id="error-category" role="alert" className="mt-1 text-sm text-status-danger-fg">
                      {fieldErrors.category}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="field-incidentDate" className="mb-1.5 block text-sm font-medium text-ink">
                    Date of Incident <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="field-incidentDate"
                    name="incidentDate"
                    type="date"
                    max={todayIso}
                    value={incidentDate}
                    onChange={(event) => {
                      setIncidentDate(event.target.value);
                      clearError("incidentDate");
                    }}
                    required
                    aria-invalid={Boolean(fieldErrors.incidentDate)}
                    aria-describedby={fieldErrors.incidentDate ? "error-incidentDate" : undefined}
                    className="ng-input tabular-nums"
                  />
                  {fieldErrors.incidentDate && (
                    <p id="error-incidentDate" role="alert" className="mt-1 text-sm text-status-danger-fg">
                      {fieldErrors.incidentDate}
                    </p>
                  )}
                </div>
              </div>

              {selectedCategory === "Other" && (
                <div>
                  <label htmlFor="field-categoryDetails" className="mb-1.5 block text-sm font-medium text-ink">
                    Describe the Type of Incident <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="field-categoryDetails"
                    name="categoryDetails"
                    type="text"
                    value={categoryDetails}
                    onChange={(event) => {
                      setCategoryDetails(event.target.value);
                      clearError("categoryDetails");
                    }}
                    placeholder="Briefly describe the incident type"
                    required
                    aria-invalid={Boolean(fieldErrors.categoryDetails)}
                    aria-describedby={fieldErrors.categoryDetails ? "error-categoryDetails" : undefined}
                    className="ng-input"
                  />
                  {fieldErrors.categoryDetails && (
                    <p id="error-categoryDetails" role="alert" className="mt-1 text-sm text-status-danger-fg">
                      {fieldErrors.categoryDetails}
                    </p>
                  )}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="field-platform" className="mb-1.5 block text-sm font-medium text-ink">
                    Where Did It Happen? <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="field-platform"
                    name="platform"
                    value={selectedPlatform}
                    onChange={(event) => {
                      setSelectedPlatform(event.target.value);
                      clearError("platform");
                    }}
                    required
                    aria-invalid={Boolean(fieldErrors.platform)}
                    aria-describedby={fieldErrors.platform ? "error-platform" : undefined}
                    className="ng-input"
                  >
                    <option value="" disabled>Select app, site, or channel</option>
                    {PLATFORM_OPTIONS.map((plat) => (
                      <option key={plat} value={plat}>{plat}</option>
                    ))}
                  </select>
                  {fieldErrors.platform && (
                    <p id="error-platform" role="alert" className="mt-1 text-sm text-status-danger-fg">
                      {fieldErrors.platform}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="field-estimatedLoss" className="mb-1.5 block text-sm font-medium text-ink">
                    Money Lost (PHP) <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                  </label>
                  <div className="flex items-stretch">
                    <span className="inline-flex shrink-0 items-center rounded-l-input border border-r-0 border-hairline-strong bg-muted-surface px-3 font-mono text-sm font-medium text-ink-muted">
                      PHP
                    </span>
                    <input
                      id="field-estimatedLoss"
                      name="estimatedLoss"
                      type="number"
                      step="0.01"
                      min="0"
                      value={estimatedLoss}
                      onChange={(event) => {
                        setEstimatedLoss(event.target.value);
                        clearError("estimatedLoss");
                      }}
                      placeholder="0.00"
                      required
                      aria-invalid={Boolean(fieldErrors.estimatedLoss)}
                      aria-describedby={fieldErrors.estimatedLoss ? "error-estimatedLoss" : undefined}
                      className="ng-input min-w-0 flex-1 rounded-l-none tabular-nums"
                    />
                  </div>
                  {fieldErrors.estimatedLoss && (
                    <p id="error-estimatedLoss" role="alert" className="mt-1 text-sm text-status-danger-fg">
                      {fieldErrors.estimatedLoss}
                    </p>
                  )}
                </div>
              </div>

              {selectedPlatform === "Other" && (
                <div>
                  <label htmlFor="field-platformDetails" className="mb-1.5 block text-sm font-medium text-ink">
                    Specify App, Website, or Channel <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="field-platformDetails"
                    name="platformDetails"
                    type="text"
                    value={platformDetails}
                    onChange={(event) => {
                      setPlatformDetails(event.target.value);
                      clearError("platformDetails");
                    }}
                    placeholder="Name the app, website, or service"
                    required
                    aria-invalid={Boolean(fieldErrors.platformDetails)}
                    aria-describedby={fieldErrors.platformDetails ? "error-platformDetails" : undefined}
                    className="ng-input"
                  />
                  {fieldErrors.platformDetails && (
                    <p id="error-platformDetails" role="alert" className="mt-1 text-sm text-status-danger-fg">
                      {fieldErrors.platformDetails}
                    </p>
                  )}
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="ng-panel p-5 sm:p-6">
            <legend className="sr-only">2. Details and Who Was Involved</legend>
            <h2 aria-hidden="true" className="text-base font-semibold text-ink">
              2. Details &amp; Who Was Involved
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="field-suspectIdentifiers" className="mb-1.5 block text-sm font-medium text-ink">
                  Suspect Contact or Account Details <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                </label>
                <input
                  id="field-suspectIdentifiers"
                  name="suspectIdentifiers"
                  type="text"
                  value={suspectIdentifiers}
                  onChange={(event) => {
                    setSuspectIdentifiers(event.target.value);
                    clearError("suspectIdentifiers");
                  }}
                  placeholder="Phone numbers, usernames, email addresses, website links, or reference numbers (write Unknown if none)"
                  required
                  aria-invalid={Boolean(fieldErrors.suspectIdentifiers)}
                  aria-describedby={fieldErrors.suspectIdentifiers ? "error-suspectIdentifiers" : undefined}
                  className="ng-input"
                />
                {fieldErrors.suspectIdentifiers && (
                  <p id="error-suspectIdentifiers" role="alert" className="mt-1 text-sm text-status-danger-fg">
                    {fieldErrors.suspectIdentifiers}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="field-narrative" className="mb-1.5 block text-sm font-medium text-ink">
                  What Happened (Step by Step) <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
                </label>
                <textarea
                  id="field-narrative"
                  name="narrative"
                  rows={6}
                  value={narrative}
                  onChange={(event) => {
                    setNarrative(event.target.value);
                    clearError("narrative");
                  }}
                  placeholder="Explain what happened in order, including approximate times, messages received, and any actions you took."
                  required
                  aria-invalid={Boolean(fieldErrors.narrative)}
                  aria-describedby={fieldErrors.narrative ? "error-narrative" : undefined}
                  className="ng-input min-h-[140px] py-2.5"
                />
                {fieldErrors.narrative && (
                  <p id="error-narrative" role="alert" className="mt-1 text-sm text-status-danger-fg">
                    {fieldErrors.narrative}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset className="ng-panel-muted p-5 sm:p-6">
            <legend className="sr-only">3. Your Contact Details (Optional)</legend>
            <h2 aria-hidden="true" className="text-base font-semibold text-ink">
              3. Your Contact Details (Optional)
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              You can stay anonymous. Leave these fields blank unless you want an investigator to contact you with follow-up questions.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="field-complainantName" className="mb-1.5 block text-sm font-medium text-ink">
                  Your Name
                </label>
                <input
                  id="field-complainantName"
                  name="complainantName"
                  type="text"
                  value={complainantName}
                  onChange={(event) => setComplainantName(event.target.value)}
                  placeholder="Optional"
                  autoComplete="name"
                  className="ng-input"
                />
              </div>

              <div>
                <label htmlFor="field-complainantContact" className="mb-1.5 block text-sm font-medium text-ink">
                  Phone Number or Email
                </label>
                <input
                  id="field-complainantContact"
                  name="complainantContact"
                  type="text"
                  value={complainantContact}
                  onChange={(event) => setComplainantContact(event.target.value)}
                  placeholder="Optional"
                  className="ng-input"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="ng-panel p-5 sm:p-6">
            <legend className="sr-only">4. Supporting Files (Screenshots, Receipts, or Emails) (Required)</legend>
            <h2 aria-hidden="true" className="text-base font-semibold text-ink">
              4. Supporting Files (Screenshots, Receipts, or Emails) <span className="text-status-danger-fg font-semibold" aria-hidden="true">*</span>
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Attach screenshots, payment receipts, chat exports, or emails. Accepted: screenshots and photos (PNG, JPG), documents (PDF, DOCX), saved emails (EML), text or chat logs (TXT, CSV, LOG), network captures (PCAP), or ZIP archives (up to 10 files, 50 MB each).
            </p>

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`mt-4 rounded-panel border border-dashed p-6 text-center transition-colors duration-150 ${
                fieldErrors.evidence
                  ? "border-status-danger-fg bg-status-danger-bg"
                  : isDragging
                    ? "border-forensic bg-forensic-tint"
                    : "border-hairline-strong bg-canvas"
              }`}
            >
              <input
                ref={evidenceInputRef}
                id="field-evidence-input"
                type="file"
                accept=".png,.jpg,.jpeg,.pdf,.docx,.pcap,.eml,.txt,.csv,.log,.zip"
                multiple
                onChange={handleEvidenceSelection}
                className="sr-only"
                tabIndex={-1}
              />
              <Upload size={28} aria-hidden="true" className="mx-auto text-forensic" />
              <p className="mt-2 text-sm font-medium text-ink">
                Drag and drop your files here, or choose files from your device
              </p>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                {evidenceFiles.length} of {MAX_FILE_COUNT} files attached
              </p>
              <div className="mt-4">
                <button
                  ref={chooseFilesButtonRef}
                  id="field-evidence"
                  type="button"
                  onClick={() => evidenceInputRef.current?.click()}
                  aria-invalid={Boolean(fieldErrors.evidence)}
                  aria-describedby={evidenceError || fieldErrors.evidence ? "error-evidence" : undefined}
                  className="ng-btn-secondary"
                >
                  Choose Files
                </button>
              </div>
            </div>

            {(evidenceError || fieldErrors.evidence) && (
              <p id="error-evidence" role="alert" className="mt-2 text-sm text-status-danger-fg">
                {evidenceError || fieldErrors.evidence}
              </p>
            )}

            {evidenceFiles.length > 0 && (
              <ul className="mt-4 divide-y divide-hairline rounded-panel border border-hairline bg-surface">
                {evidenceFiles.map((file) => (
                  <li
                    key={getFileKey(file)}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText size={16} aria-hidden="true" className="shrink-0 text-ink-muted" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                        <p className="text-xs text-ink-muted tabular-nums">{formatFileSize(file.size)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isPreviewableFile(file) && (
                        <button
                          type="button"
                          onClick={() => setPreviewFile(file)}
                          className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>Preview</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeEvidenceFile(file)}
                        aria-label={`Remove ${file.name}`}
                        className="ng-btn-danger min-h-[44px] px-2.5 py-1 text-xs lg:min-h-[36px]"
                      >
                        <X size={14} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-start gap-3 rounded-panel border border-hairline bg-muted-surface p-3.5 text-sm leading-5 text-ink-muted">
              <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                <ShieldCheck size={18} className="text-forensic" />
              </span>
              <p>
                When you submit, NewGuard automatically locks each file with a digital fingerprint and logs every access so your files cannot be altered.
              </p>
            </div>
          </fieldset>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-panel border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm leading-5 text-status-danger-fg"
            >
              <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                <AlertCircle size={17} />
              </span>
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-hairline pt-4 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => navigate("/homepage")}
              className="ng-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="ng-btn-primary">
              {isSubmitting ? "Submitting Report..." : "Submit Report"}
            </button>
          </div>
        </form>
      </main>

      {isSuccessDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-authority/60 p-4"
          onClick={closeSuccessDialog}
        >
          <section
            ref={successDialogRef}
            tabIndex={-1}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="report-success-title"
            aria-describedby="report-success-message"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-modal border border-hairline-strong bg-surface p-6"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-panel border border-status-verified-border bg-status-verified-bg text-status-verified-fg">
                <CheckCircle2 size={22} aria-hidden="true" />
              </span>
              <div>
                <h2 id="report-success-title" className="text-lg font-semibold text-ink">
                  Report Submitted
                </h2>
                <p id="report-success-message" className="text-sm text-ink-secondary">
                  Your report has been received and your files are locked with a digital fingerprint.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-panel border border-hairline-strong bg-canvas p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Your Tracking Code
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <code className="font-mono text-xl font-semibold text-ink tabular-nums">
                  {trackingId}
                </code>
                <button
                  type="button"
                  onClick={copyTrackingId}
                  className="ng-btn-secondary min-h-[44px] px-3 text-sm"
                >
                  {copyFeedback.ok ? (
                    <Check size={15} aria-hidden="true" className="text-status-verified-fg" />
                  ) : (
                    <Copy size={15} aria-hidden="true" />
                  )}
                  <span>{copyFeedback.ok ? "Copied" : "Copy Code"}</span>
                </button>
              </div>
              <p
                role={copyFeedback.message ? (copyFeedback.ok ? "status" : "alert") : "status"}
                aria-live="polite"
                className={
                  copyFeedback.message
                    ? `mt-2 text-xs font-medium ${copyFeedback.ok ? "text-status-verified-fg" : "text-status-danger-fg"}`
                    : "sr-only"
                }
              >
                {copyFeedback.message}
              </p>
            </div>

            <div className="mt-4 rounded-panel border border-status-pending-border bg-status-pending-bg p-3.5 text-sm text-status-pending-fg">
              <p>
                <strong>Save this tracking code now.</strong> Because no account was created, this code is the only way to check updates on your report.
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => navigate("/homepage")}
                className="ng-btn-secondary"
              >
                Back to Home
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => navigate(`/homepage/track?trackingId=${encodeURIComponent(trackingId)}`)}
                className="ng-btn-primary"
              >
                Check Report Status
              </button>
            </div>
          </section>
        </div>
      )}

      {previewFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-authority/60 p-4"
          onClick={closePreviewDialog}
        >
          <section
            ref={previewDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={`Preview of ${previewFile.name}`}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-modal border border-hairline-strong bg-surface"
          >
            <header className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-3.5">
              <strong className="truncate text-sm font-semibold text-ink">{previewFile.name}</strong>
              <button
                type="button"
                onClick={closePreviewDialog}
                aria-label="Close preview"
                className="ng-btn-secondary min-h-[44px] min-w-[44px] p-2"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>
            <div className="flex-1 overflow-auto bg-canvas p-4">
              {previewUrl && previewFile.type.startsWith("image/") && (
                <img
                  src={previewUrl}
                  alt={`Preview of ${previewFile.name}`}
                  className="mx-auto max-h-[68vh] w-auto rounded-input border border-hairline object-contain"
                />
              )}
              {previewUrl && previewFile.type === "application/pdf" && (
                <iframe
                  src={previewUrl}
                  sandbox=""
                  title={`Preview of ${previewFile.name}`}
                  className="h-[65vh] w-full rounded-input border border-hairline bg-surface"
                />
              )}
              {["txt", "csv", "log", "eml"].includes(getFileExtension(previewFile)) && (
                <pre className="whitespace-pre-wrap break-words rounded-input border border-hairline bg-surface p-4 font-mono text-xs leading-relaxed text-ink">
                  {previewText}
                </pre>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
