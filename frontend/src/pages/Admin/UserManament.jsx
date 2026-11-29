import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import AdminHeader from "../../Components/navbar/AdminHeader";
import { ProvisionStaffModal } from "../../Components/Elements/AddNewStaff";
import { SessionProvisioningLog } from "../../Components/Elements/SessionProvisonLog";
import axiosClient from "../../api/axiosClient";

const formatRoleLabel = (role) => {
  if (role === "ADMIN") return "Admin";
  if (role === "ANALYST") return "Analyst";
  return "Investigator";
};

const formatDate = (value) => {
  if (!value) return "Not recorded";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "Not recorded" : parsed.toLocaleDateString("en-CA");
};

export default function UserManament() {
  const [isProvisionModalOpen, setProvisionModalOpen] = useState(false);
  const [entries, setEntries] = useState([]);
  const [fetchError, setFetchError] = useState("");
  const [provisionError, setProvisionError] = useState("");
  const [isProvisioningStaff, setIsProvisioningStaff] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [removingStaffId, setRemovingStaffId] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isLoadingStaff, setIsLoadingStaff] = useState(true);

  const loadStaff = useCallback(async () => {
    setIsLoadingStaff(true);
    setFetchError("");
    try {
      const res = await axiosClient.get("/auth/users");
      const users = res.data.users || [];
      setEntries(
        users.map((u) => ({
          id: u.id || u._id,
          name: u.name,
          email: u.email,
          role: formatRoleLabel(u.role),
          rawRole: u.role,
          assignedCaseCount: u.assignedCaseCount || 0,
          createdAt: formatDate(u.createdAt),
        }))
      );
    } catch (err) {
      setFetchError(err.response?.data?.message || "Unable to load active staff accounts.");
    } finally {
      setIsLoadingStaff(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleStaffSave = async (staff) => {
    if (isProvisioningStaff) return;
    setProvisionError("");
    setStatusMessage("");
    setIsProvisioningStaff(true);
    try {
      const res = await axiosClient.post("/auth/register", {
        name: staff.name,
        email: staff.email,
        password: staff.password,
        role: staff.role,
      });
      const u = res.data.user;
      setEntries((current) => [
        {
          id: u.id || u._id,
          name: u.name,
          email: u.email,
          role: formatRoleLabel(u.role),
          rawRole: u.role,
          assignedCaseCount: 0,
          createdAt: formatDate(new Date()),
        },
        ...current,
      ]);
      setProvisionModalOpen(false);
      setStatusMessage(`Added staff account ${u.name} (${u.email}).`);
    } catch (err) {
      setProvisionError(err.response?.data?.message || "Unable to add staff account.");
    } finally {
      setIsProvisioningStaff(false);
    }
  };

  const handleStaffRemove = async (id) => {
    if (removingStaffId) return;
    setRemovingStaffId(id);
    setRemoveError("");
    setStatusMessage("");
    const target = entries.find((entry) => entry.id === id);
    try {
      await axiosClient.delete(`/auth/users/${id}`);
      setEntries((current) => current.filter((entry) => entry.id !== id));
      if (target) {
        setStatusMessage(
          `Deactivated ${target.name}. Any previously assigned cases have been returned to the unassigned queue.`
        );
      }
    } catch (err) {
      setRemoveError(err.response?.data?.message || "Failed to deactivate staff account.");
    } finally {
      setRemovingStaffId("");
    }
  };

  const investigatorCount = entries.filter((entry) => entry.rawRole !== "ADMIN").length;
  const adminCount = entries.filter((entry) => entry.rawRole === "ADMIN").length;

  return (
    <>
      <AdminHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:py-8">
        <header className="flex flex-col justify-between gap-4 border-b border-hairline pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Staff Accounts
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Add investigators, view assigned case counts, and deactivate accounts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadStaff}
              disabled={isLoadingStaff}
              className="ng-btn-secondary"
            >
              <RefreshCw size={15} aria-hidden="true" className={isLoadingStaff ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setProvisionError("");
                setProvisionModalOpen(true);
              }}
              className="ng-btn-primary"
            >
              <UserPlus size={16} aria-hidden="true" />
              <span>Add New Staff</span>
            </button>
          </div>
        </header>

        <section aria-label="Staff directory summary" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="ng-panel px-4 py-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Active Accounts</p>
            <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{entries.length}</p>
            <p className="mt-0.5 text-xs text-ink-secondary">Active staff logins</p>
          </div>
          <div className="ng-panel px-4 py-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Investigators</p>
            <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{investigatorCount}</p>
            <p className="mt-0.5 text-xs text-ink-secondary">Can be assigned cases</p>
          </div>
          <div className="ng-panel px-4 py-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Administrators</p>
            <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{adminCount}</p>
            <p className="mt-0.5 text-xs text-ink-secondary">Full admin and audit access</p>
          </div>
        </section>

        {statusMessage && (
          <div
            role="status"
            className="mt-5 rounded-panel border border-status-verified-border bg-status-verified-bg px-4 py-3 text-sm font-medium text-status-verified-fg"
          >
            {statusMessage}
          </div>
        )}

        {(fetchError || removeError) && (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-status-danger-border bg-status-danger-bg px-4 py-3 text-sm leading-5 text-status-danger-fg"
          >
            <div className="flex items-start gap-2">
              <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                <AlertCircle size={17} />
              </span>
              <span>{fetchError || removeError}</span>
            </div>
            {fetchError && (
              <button type="button" onClick={loadStaff} className="ng-btn-secondary min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]">
                Retry
              </button>
            )}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 lg:col-span-8">
            <SessionProvisioningLog
              entries={entries}
              onRemove={handleStaffRemove}
              removingStaffId={removingStaffId}
              isLoading={isLoadingStaff}
            />
          </div>

          <aside className="space-y-4 lg:col-span-4">
            <section className="ng-panel p-5">
              <h2 className="text-base font-semibold text-ink">Staff Permissions</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Investigators and analysts can view their assigned cases, download evidence, run SHA-256 integrity checks, post updates, and export PDF reports for resolved or closed cases.
              </p>
              <dl className="mt-4 space-y-2 border-t border-hairline pt-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Password Rule</dt>
                  <dd className="font-mono font-medium text-ink">8+ chars, 1 symbol</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ink-muted">Staff Email Domain</dt>
                  <dd className="font-mono font-medium text-ink">@newguard.local</dd>
                </div>
              </dl>
            </section>

            <section className="ng-panel-muted p-5">
              <div className="flex items-start gap-2.5">
                <span className="inline-flex h-5 shrink-0 items-center" aria-hidden="true">
                  <ShieldCheck size={18} className="text-forensic" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold leading-5 text-ink">Deactivation &amp; Audit Trail</h2>
                  <p className="mt-1 text-sm leading-relaxed text-ink-muted">
                    Every evidence view, download, integrity check, and case update is recorded in the Chain of Custody log. Deactivating an account unassigns its open cases and records the transfer.
                  </p>
                </div>
              </div>
            </section>
          </aside>
        </div>

        <ProvisionStaffModal
          isOpen={isProvisionModalOpen}
          onSave={handleStaffSave}
          serverError={provisionError}
          isSubmitting={isProvisioningStaff}
          onClose={() => {
            setProvisionModalOpen(false);
            setProvisionError("");
          }}
        />
      </main>
    </>
  );
}
