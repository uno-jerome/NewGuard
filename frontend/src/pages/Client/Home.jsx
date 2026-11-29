import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronDown, Search } from "lucide-react";
import ClientHeader from "../../Components/navbar/ClientHeader";
import BrandMark from "../../Components/BrandMark";

const PROCESS_STEPS = [
  {
    number: "01",
    title: "Submit Anonymously",
    description:
      "Send your report without making an account. You can leave your name and contact details blank, and you will receive a private tracking code (CASE-YYYY-XXXXX).",
  },
  {
    number: "02",
    title: "Files Locked Against Tampering",
    description:
      "As soon as you upload screenshots, receipts, or emails, NewGuard records a unique digital fingerprint for each file and logs every time it is accessed.",
  },
  {
    number: "03",
    title: "Investigator Review",
    description:
      "An assigned investigator reviews your details, checks that your uploaded files still match their original fingerprints, and posts status updates.",
  },
  {
    number: "04",
    title: "Resolution and Record",
    description:
      "Once the review finishes, your case moves to Resolved and then Closed, keeping a permanent record of your report, verified files, and updates.",
  },
];

const EVIDENCE_GUIDELINES = [
  {
    title: "Unedited Screenshots and Files",
    body: "Upload original screenshots, emails, and files without cropping, blurring, or drawing over them. Keep dates, times, web addresses, and sender details visible.",
  },
  {
    title: "Receipts, Chats, and Account Details",
    body: "Save full chat conversations along with bank or e-wallet receipts (such as GCash or Maya reference numbers), wallet addresses, phone numbers, and usernames.",
  },
  {
    title: "Accepted File Types and Limits",
    body: "You can attach up to 10 files (50 MB max per file), including screenshots and photos (PNG, JPG), documents (PDF, DOCX), saved emails (EML), text or chat logs (TXT, CSV, LOG), network captures (PCAP), or ZIP archives.",
  },
];

const FAQ_ITEMS = [
  {
    id: "anonymity",
    question: "Can I report an incident without giving my name?",
    answer:
      "Yes. Your name and contact information are optional. If you leave them blank, your report is saved anonymously and you can follow updates using your tracking code.",
    defaultOpen: true,
  },
  {
    id: "integrity",
    question: "How are my uploaded files protected from tampering?",
    answer:
      "When you upload a file, NewGuard automatically creates a unique digital fingerprint for it and saves it to a locked activity log. Investigators can recheck the file later to prove it has not been altered since you submitted it.",
    defaultOpen: false,
  },
  {
    id: "tracking-key",
    question: "What if I lose my tracking code?",
    answer:
      "Because NewGuard does not require an account or password, a lost tracking code cannot be recovered. Copy or write down your CASE-YYYY-XXXXX code right after you submit your report.",
    defaultOpen: false,
  },
  {
    id: "workflow",
    question: "What happens after I submit a report?",
    answer:
      "Each report moves through five stages: Reported, Under Review, Investigating, Resolved, and Closed. You can check your current stage and any investigator updates anytime on the Check Report Status page.",
    defaultOpen: false,
  },
];

export default function ClientHome() {
  const navigate = useNavigate();
  const [quickTrackingId, setQuickTrackingId] = useState("");
  const [lookupError, setLookupError] = useState("");

  const handleQuickLookup = (event) => {
    event.preventDefault();
    const cleaned = quickTrackingId.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleaned) {
      setLookupError("Enter your tracking code, such as CASE-2026-00001.");
      return;
    }
    setLookupError("");
    navigate(`/homepage/track?trackingId=${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <ClientHeader />

      <main id="main-content" tabIndex={-1} className="flex-1">
        <section className="border-b border-hairline bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-16">
            <div className="lg:col-span-7">
              <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Have you been scammed, hacked, or harassed online?
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-secondary">
                Report online scams, phishing, hacked accounts, identity theft, or online harassment
                without creating an account. Attach your screenshots, receipts, or emails, and NewGuard
                locks each file with a digital fingerprint so it cannot be altered.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link to="/homepage/report" className="ng-btn-primary">
                  Report an Incident
                </Link>
                <a href="#evidence-guidelines" className="ng-btn-secondary">
                  What to Attach
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="ng-panel-muted p-6 text-ink">
                <h2 className="text-base font-semibold text-ink">Check Your Report Status</h2>
                <p className="mt-1 text-sm text-ink-secondary">
                  Enter the tracking code you received after submitting your report.
                </p>

                <form onSubmit={handleQuickLookup} className="mt-4 space-y-3" noValidate>
                  <div>
                    <label
                      htmlFor="quick-tracking-id"
                      className="mb-1.5 block text-sm font-medium text-ink"
                    >
                      Tracking Code
                    </label>
                    <input
                      id="quick-tracking-id"
                      type="text"
                      value={quickTrackingId}
                      onChange={(event) => {
                        setQuickTrackingId(event.target.value);
                        if (lookupError) setLookupError("");
                      }}
                      placeholder="CASE-2026-00001"
                      autoComplete="off"
                      aria-invalid={Boolean(lookupError)}
                      aria-describedby={lookupError ? "quick-lookup-error" : "quick-lookup-hint"}
                      className="ng-input font-mono uppercase"
                    />
                    {lookupError ? (
                      <p id="quick-lookup-error" role="alert" className="mt-1.5 text-sm text-status-danger-fg">
                        {lookupError}
                      </p>
                    ) : (
                      <p id="quick-lookup-hint" className="mt-1.5 text-xs text-ink-muted">
                        Example format: CASE-YYYY-XXXXX (no account needed)
                      </p>
                    )}
                  </div>
                  <button type="submit" className="ng-btn-primary w-full">
                    <Search size={16} aria-hidden="true" />
                    <span>Check Status</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="process-heading" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="max-w-2xl">
            <h2 id="process-heading" className="text-2xl font-semibold tracking-tight text-ink">
              How Reporting Works
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              What happens from the moment you send a report to when a case is closed.
            </p>
          </div>

          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((step) => (
              <li
                key={step.number}
                className="flex flex-col rounded-b-panel border-x border-b border-t-2 border-x-hairline border-b-hairline border-t-forensic bg-surface p-5"
              >
                <span className="font-mono text-sm font-semibold text-forensic tabular-nums">
                  {step.number}
                </span>
                <h3 className="mt-2 text-base font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="evidence-guidelines"
          aria-labelledby="guidelines-heading"
          className="border-y border-hairline bg-surface"
        >
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-14">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <h2 id="guidelines-heading" className="text-2xl font-semibold tracking-tight text-ink">
                  What to Include With Your Report
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  Good supporting files help investigators review your case faster. Keep originals intact whenever possible.
                </p>
              </div>
              <Link to="/homepage/report" className="ng-btn-secondary shrink-0">
                Start a Report
              </Link>
            </div>

            <div className="mt-8 grid gap-8 border-t border-hairline pt-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-hairline">
              {EVIDENCE_GUIDELINES.map((item, idx) => (
                <div
                  key={item.title}
                  className={idx === 0 ? "md:pr-8" : idx === 1 ? "md:px-8" : "md:pl-8"}
                >
                  <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-labelledby="faq-heading" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 id="faq-heading" className="text-2xl font-semibold tracking-tight text-ink">
                Common Questions
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Answers about privacy, how your files are protected, lost tracking codes, and report updates.
              </p>
            </div>

            <div className="divide-y divide-hairline rounded-panel border border-hairline bg-surface lg:col-span-8">
              {FAQ_ITEMS.map((item) => (
                <details key={item.id} open={item.defaultOpen} className="group">
                  <summary className="flex min-h-[52px] list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-ink transition-colors duration-150 hover:bg-canvas [&::-webkit-details-marker]:hidden">
                    <span>{item.question}</span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180"
                    />
                  </summary>
                  <div className="border-t border-hairline px-5 py-4 text-sm leading-relaxed text-ink-secondary">
                    {item.answer}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <BrandMark variant="dark" />
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-ink-secondary">
              NewGuard lets you report online scams, account hacks, and cybercrime with supporting files,
              and check your report status online. This site is not an emergency service. If anyone is in
              immediate physical danger, contact local emergency authorities right away.
            </p>
          </div>

          <div className="md:col-span-4 md:flex md:justify-end">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Quick Links
              </h2>
              <ul className="mt-2 space-y-0.5 text-sm">
                <li>
                  <Link
                    to="/homepage/report"
                    className="inline-flex min-h-[44px] items-center text-ink-secondary hover:text-forensic hover:underline"
                  >
                    Report an Incident
                  </Link>
                </li>
                <li>
                  <Link
                    to="/homepage/track"
                    className="inline-flex min-h-[44px] items-center text-ink-secondary hover:text-forensic hover:underline"
                  >
                    Check Report Status
                  </Link>
                </li>
                <li>
                  <a
                    href="#evidence-guidelines"
                    className="inline-flex min-h-[44px] items-center text-ink-secondary hover:text-forensic hover:underline"
                  >
                    What to Attach
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
