import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import BrandMark from "../BrandMark";

function getInitials(name, email, fallback) {
  const source = (name || email || fallback).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export default function StaffHeader({
  items,
  homePath,
  homeLabel,
  subtitle,
  roleLabel,
  navLabel,
  mobileNavId,
  mobileNavLabel,
  initialsFallback = "NG",
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user, logout } = useAuth();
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

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-white/15 bg-authority text-ink-inverse">
        <div className="mx-auto flex min-h-[60px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to={homePath}
              className="inline-flex min-h-[44px] items-center rounded-input py-1"
              aria-label={homeLabel}
            >
              <BrandMark variant="inverse" subtitle={subtitle} />
            </Link>

            <nav aria-label={navLabel} className="hidden items-center gap-1 lg:flex">
              {items.map((item) => {
                const active = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-[44px] items-center border-b-2 px-3 text-sm font-medium transition-colors duration-150 ${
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

          <div className="hidden items-center gap-3 lg:flex">
            {isAuthenticated && user ? (
              <>
                <span className="rounded-input border border-forensic-bright/40 bg-white/10 px-2 py-0.5 text-xs font-semibold text-forensic-bright">
                  {roleLabel}
                </span>
                <div className="flex items-center gap-2.5 border-l border-white/15 pl-3">
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-input bg-forensic-solid text-xs font-semibold text-white"
                    aria-hidden="true"
                  >
                    {getInitials(user.name, user.email, initialsFallback)}
                  </span>
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-medium text-ink-inverse">{user.name}</span>
                    <span className="font-mono text-xs text-authority-muted">{user.email}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-panel border border-white/40 px-3 text-sm font-medium text-authority-muted transition-colors duration-150 hover:border-white/60 hover:bg-white/10 hover:text-ink-inverse"
                >
                  <LogOut size={15} aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center rounded-panel border border-white/40 px-3.5 text-sm font-medium text-ink-inverse hover:bg-white/10"
              >
                Staff Sign In
              </Link>
            )}
          </div>

          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-panel border border-white/40 px-3 text-sm font-medium text-ink-inverse hover:bg-white/10 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls={mobileNavId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            <span>{menuOpen ? "Close" : "Menu"}</span>
          </button>
        </div>

        {menuOpen && (
          <nav
            id={mobileNavId}
            aria-label={mobileNavLabel}
            className="border-t border-white/15 bg-authority px-4 py-3 lg:hidden"
          >
            <div className="flex flex-col gap-1">
              {items.map((item) => {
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

              {isAuthenticated && user && (
                <div className="mt-2 border-t border-white/15 pt-3">
                  <div className="mb-2 flex items-center justify-between px-3">
                    <div>
                      <p className="text-sm font-medium text-ink-inverse">{user.name}</p>
                      <p className="font-mono text-xs text-authority-muted">{user.email}</p>
                    </div>
                    <span className="rounded-input border border-forensic-bright/40 bg-white/10 px-2 py-0.5 text-xs font-semibold text-forensic-bright">
                      {roleLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-input px-3 text-left text-sm font-medium text-authority-muted hover:bg-white/10 hover:text-ink-inverse"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
