export default function BrandMark({ variant = "inverse", subtitle = "" }) {
  const isInverse = variant === "inverse";
  const strokePrimary = isInverse ? "var(--ng-accent-bright)" : "var(--ng-accent)";
  const strokeLines = isInverse ? "var(--text-inverse)" : "var(--text-primary)";

  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M16 3.5L26 7.5V15.5C26 21.5 21.7 26.3 16 28.2C10.3 26.3 6 21.5 6 15.5V7.5L16 3.5Z"
          stroke={strokePrimary}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M11 12.2H21M11 16.2H21M11 20.2H16.8"
          stroke={strokeLines}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className={`text-[1.0625rem] font-semibold tracking-tight ${
            isInverse ? "text-ink-inverse" : "text-ink"
          }`}
        >
          NewGuard
        </span>
        {subtitle && (
          <span
            className={`mt-0.5 text-[0.6875rem] font-medium tracking-wide ${
              isInverse ? "text-authority-muted" : "text-ink-muted"
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
