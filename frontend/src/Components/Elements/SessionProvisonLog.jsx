import { useState } from "react";

const nameOf = ({ name, email }) => name?.trim() || (email ? email.split("@")[0] : "Staff");

export function SessionProvisioningLog({ entries, onRemove, removingStaffId = "", isLoading = false }) {
  const [confirmingId, setConfirmingId] = useState(null);

  return (
    <section aria-label="Active staff accounts" className="ng-panel overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Active Staff</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Staff members who can sign in to NewGuard.
          </p>
        </div>
        <span className="rounded-input border border-hairline-strong bg-muted-surface px-2.5 py-1 font-mono text-xs font-semibold text-ink tabular-nums">
          {entries.length} {entries.length === 1 ? "account" : "accounts"}
        </span>
      </header>

      {isLoading ? (
        <div role="status" className="p-8 text-center text-sm text-ink-secondary">
          Loading active staff accounts...
        </div>
      ) : entries.length === 0 ? (
        <div className="p-8 text-center text-sm text-ink-secondary">
          No active staff accounts found. Select Add New Staff to create an account.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="border-b border-hairline-strong bg-muted-surface text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Staff Member</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Assigned Cases</th>
                <th scope="col" className="px-4 py-3">Created</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-surface">
              {entries.map((entry) => {
                const isAdmin = entry.role === "Admin" || entry.rawRole === "ADMIN";
                const isConfirming = confirmingId === entry.id;
                const isRemoving = removingStaffId === entry.id;

                return (
                  <tr key={entry.id} className="transition-colors duration-150 hover:bg-canvas">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink">{nameOf(entry)}</p>
                      <p className="font-mono text-xs text-ink-muted">{entry.email}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className={`ng-badge ${isAdmin ? "ng-badge-pending" : "ng-badge-active"}`}>
                        {entry.role}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-ink-secondary tabular-nums">
                      {entry.assignedCaseCount ?? 0}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-ink-secondary tabular-nums">
                      {entry.createdAt || "Not recorded"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      {isAdmin ? (
                        <span className="text-xs text-ink-muted">Protected</span>
                      ) : isConfirming ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={Boolean(removingStaffId)}
                            onClick={async () => {
                              await onRemove(entry.id);
                              setConfirmingId(null);
                            }}
                            className="ng-btn-danger min-h-[44px] px-2.5 py-1 text-xs lg:min-h-[36px]"
                          >
                            {isRemoving ? "Deactivating..." : "Confirm Deactivate"}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(removingStaffId)}
                            onClick={() => setConfirmingId(null)}
                            className="ng-btn-secondary min-h-[44px] px-2.5 py-1 text-xs lg:min-h-[36px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(removingStaffId)}
                          onClick={() => setConfirmingId(entry.id)}
                          className="ng-btn-danger min-h-[44px] px-3 py-1 text-xs lg:min-h-[36px]"
                        >
                          Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
