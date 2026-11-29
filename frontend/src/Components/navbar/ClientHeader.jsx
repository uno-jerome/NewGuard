import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import BrandMark from "../BrandMark";

const NAV_ITEMS = [
  { label: "Report an Incident", path: "/homepage/report" },
  { label: "Check Report Status", path: "/homepage/track" },
];

export default function ClientHeader() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-white/15 bg-authority text-ink-inverse">
        <div className="mx-auto flex min-h-[60px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link
              to="/homepage"
              className="inline-flex min-h-[44px] items-center rounded-input py-1"
              aria-label="NewGuard Home"
            >
              <BrandMark variant="inverse" subtitle="Online Incident Reporting" />
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-[44px] items-center border-b-2 px-3.5 text-sm font-medium transition-colors duration-150 ${
                      active
                        ? "border-forensic-bright text-ink-inverse"
                        : "border-transparent text-authority-muted hover:border-white/40 hover:text-ink-inverse"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-panel border border-white/40 px-3 text-sm font-medium text-ink-inverse hover:bg-white/10 md:hidden"
            aria-expanded={menuOpen}
            aria-controls="client-mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            <span>{menuOpen ? "Close" : "Menu"}</span>
          </button>
        </div>

        {menuOpen && (
          <nav
            id="client-mobile-nav"
            aria-label="Mobile navigation"
            className="border-t border-white/15 bg-authority px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <Link
                to="/homepage"
                aria-current={location.pathname === "/homepage" ? "page" : undefined}
                className={`flex min-h-[44px] items-center rounded-input px-3 text-sm font-medium ${
                  location.pathname === "/homepage"
                    ? "bg-white/10 text-forensic-bright"
                    : "text-ink-inverse hover:bg-white/10"
                }`}
              >
                Home
              </Link>
              {NAV_ITEMS.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-[44px] items-center rounded-input px-3 text-sm font-medium ${
                      active
                        ? "bg-white/10 text-forensic-bright"
                        : "text-ink-inverse hover:bg-white/10"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
