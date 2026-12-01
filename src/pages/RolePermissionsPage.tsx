import { usePageTitle } from '../features/layout/usePageTitle';
import { useState } from 'react';
import type { ShopPermission } from '../services/api';
import { useGetRolePermissionsQuery, useUpdateRolePermissionsMutation } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { formatDateTime } from '../utils/date';
import { ScrollableTableCard } from '../components/ui/ScrollableTableCard';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { PERMISSION_ROWS, summarizeRolePermissionChanges, togglePermission } from './role-permissions';
import { ConfirmChangesDialog } from '../components/ui/ConfirmChangesDialog';
import { UnsavedBadge } from '../components/ui/UnsavedBadge';
import { ErrorCard } from '../components/ui/ErrorCard';
import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';

export function RolePermissionsPage() {
  usePageTitle('Roles');
  const { data, isLoading, isError, error: loadError, isFetching, refetch } = useGetRolePermissionsQuery();
  const [updateRolePermissions, { isLoading: isSaving }] = useUpdateRolePermissionsMutation();

  const [manager, setManager] = useState<ShopPermission[]>([]);
  const [staff, setStaff] = useState<ShopPermission[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Copy each newly loaded set into the form (adjusted during render, not in an effect).
  const [syncedData, setSyncedData] = useState<typeof data>(undefined);
  if (data !== syncedData) {
    setSyncedData(data);
    if (data) {
      setManager(data.manager);
      setStaff(data.staff);
    }
  }

  const sortedJson = (list: readonly string[]) => JSON.stringify([...list].sort());
  const isDirty = !!data && (sortedJson(manager) !== sortedJson(data.manager) || sortedJson(staff) !== sortedJson(data.staff));
  const blocker = useUnsavedGuard(isDirty);

  function toggle(role: 'manager' | 'staff', key: ShopPermission) {
    setSaved(false);
    const setter = role === 'manager' ? setManager : setStaff;
    setter((prev) => togglePermission(prev, key));
  }

  async function handleSave() {
    setError(null);
    setSaved(false);
    try {
      await updateRolePermissions({ updateRolePermissionsRequestDto: { manager, staff } }).unwrap();
      setSaved(true);
      setConfirming(false);
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to save role permissions'));
    }
  }

  if (isLoading) {
    return <LoadingScreen title="Loading roles" subtitle="Fetching the platform permission matrix." />;
  }
  if (isError || !data) {
    return <ErrorCard resource="role permissions" error={loadError} onRetry={() => refetch()} retrying={isFetching} />;
  }

  return (
    <div>
      {blocker.state === 'blocked' && (
        <UnsavedChangesDialog onStay={() => blocker.reset()} onDiscard={() => blocker.proceed()} />
      )}
      {confirming && (
        <ConfirmChangesDialog
          title="Save role permissions?"
          changes={summarizeRolePermissionChanges(data, { manager, staff })}
          note="This changes what managers and staff can do at every restaurant on the platform."
          onConfirm={handleSave}
          onCancel={() => { setConfirming(false); setError(null); }}
          confirming={isSaving}
          error={error}
        />
      )}
      <div className="mb-[18px]">
        <div className="text-[13px] text-muted">Platform</div>
        <h1 className="mt-0.5 font-display text-[30px] leading-tight font-semibold text-ink">Roles &amp; Permissions</h1>
        <p className="mt-1 text-sm text-muted">
          {data.updatedAt ? `Last changed ${formatDateTime(data.updatedAt)}` : 'No changes yet.'}
        </p>
      </div>

      <div data-testid="roles-content" className="max-w-[720px]">
      <ScrollableTableCard>
        <WriteFieldset>
        <div className="hidden sm:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line-soft">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Permission
              </th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Owner
              </th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Manager
              </th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                Staff
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {PERMISSION_ROWS.map((row) => (
              <tr key={row.key} className="hover:bg-cream transition-colors">
                <td className="px-4 py-3 font-medium text-ink">{row.label}</td>
                <td className="px-4 py-3 text-center">
                  <input type="checkbox" checked disabled className="w-4 h-4 accent-accent" aria-label={`${row.label}: Owner`} />
                </td>
                <td className="px-4 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={manager.includes(row.key)}
                    onChange={() => toggle('manager', row.key)}
                    className="w-4 h-4 accent-accent"
                    aria-label={`${row.label}: Manager`}
                  />
                </td>
                <td className="px-4 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={staff.includes(row.key)}
                    onChange={() => toggle('staff', row.key)}
                    className="w-4 h-4 accent-accent"
                    aria-label={`${row.label}: Staff`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <ul className="sm:hidden divide-y divide-line-soft" data-testid="roles-mobile-list">
          {PERMISSION_ROWS.map((row) => (
            <li key={row.key} className="px-4 py-3">
              <p className="text-sm font-medium text-ink mb-2">{row.label}</p>
              <div className="grid grid-cols-3 gap-2 text-xs text-muted">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked disabled className="w-4 h-4 accent-accent" aria-label={`${row.label}: Owner`} />
                  Owner
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={manager.includes(row.key)}
                    onChange={() => toggle('manager', row.key)}
                    className="w-4 h-4 accent-accent"
                    aria-label={`${row.label}: Manager`}
                  />
                  Manager
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={staff.includes(row.key)}
                    onChange={() => toggle('staff', row.key)}
                    className="w-4 h-4 accent-accent"
                    aria-label={`${row.label}: Staff`}
                  />
                  Staff
                </label>
              </div>
            </li>
          ))}
        </ul>
        </WriteFieldset>
      </ScrollableTableCard>

      <WriteOnly>
        <div className="mt-4 flex items-center gap-4">
          <button
            onClick={() => { setError(null); setConfirming(true); }}
            disabled={isSaving || !isDirty}
            className="bg-accent text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-accent-strong disabled:opacity-50 transition-colors"
          >
            {isSaving ? 'Saving…' : 'Save Changes'}
          </button>
          <UnsavedBadge show={isDirty} />
          {saved && <p className="text-green-600 text-sm">Saved successfully.</p>}
        </div>
      </WriteOnly>
      </div>
    </div>
  );
}
