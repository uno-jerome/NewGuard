import { useEffect } from "react";
import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Login from "./pages/Log-in";
import ClientHome from "./pages/Client/Home";
import IncidentReport from "./pages/Client/IncidentReport";
import TrackReport from "./pages/Client/TrackReport";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import AdminCaseUpdate from "./pages/Admin/AdminCaseUpdate";
import AuditLog from "./pages/Admin/AuditLog";
import UserManament from "./pages/Admin/UserManament";
import AnalystDashboard from "./pages/Analyst/AnalystDashboard";
import AnalystCaseUpdate from "./pages/Analyst/AnalystCaseUpdate";

const INVESTIGATOR_ROLES = ["INVESTIGATOR", "ANALYST"];

function RequireRole({ roles }) {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    const homePath = user.role === "ADMIN"
      ? "/admin"
      : INVESTIGATOR_ROLES.includes(user.role)
        ? "/analyst"
        : "/login";
    return <Navigate to={homePath} replace />;
  }

  return <Outlet />;
}

function TrackRedirect() {
  const location = useLocation();
  return <Navigate to={`/homepage/track${location.search}`} replace />;
}

const ROUTE_TITLES = {
  "/homepage": "NewGuard | Online Cybercrime Reporting",
  "/homepage/report": "Report an Incident | NewGuard",
  "/homepage/track": "Check Report Status | NewGuard",
  "/login": "Staff Sign In | NewGuard",
  "/admin": "All Cases | NewGuard Admin",
  "/admin/case-update": "Case Details | NewGuard Admin",
  "/admin/users": "Staff Accounts | NewGuard Admin",
  "/admin/audit": "Chain of Custody Audit Log | NewGuard Admin",
  "/analyst": "My Assigned Cases | NewGuard",
  "/analyst/case-update": "Case Details | NewGuard",
};

export default function App() {
  const location = useLocation();

  useEffect(() => {
    document.title = ROUTE_TITLES[location.pathname] || "NewGuard | Online Cybercrime Reporting";
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Routes>
        <Route path="/" element={<Navigate to="/homepage" replace />} />
        <Route path="/track" element={<TrackRedirect />} />
        <Route path="/login" element={<Login />} />

        <Route path="/homepage" element={<ClientHome />} />
        <Route path="/homepage/report" element={<IncidentReport />} />
        <Route path="/homepage/track" element={<TrackReport />} />

        <Route element={<RequireRole roles={["ADMIN"]} />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/case-update" element={<AdminCaseUpdate />} />
          <Route path="/admin/audit" element={<AuditLog />} />
          <Route path="/admin/users" element={<UserManament />} />
          <Route path="/admin/users/provision" element={<Navigate to="/admin/users" replace />} />
        </Route>

        <Route element={<RequireRole roles={INVESTIGATOR_ROLES} />}>
          <Route path="/analyst" element={<AnalystDashboard />} />
          <Route path="/analyst/case-update" element={<AnalystCaseUpdate />} />
        </Route>

        <Route path="*" element={<Navigate to="/homepage" replace />} />
      </Routes>
    </div>
  );
}
