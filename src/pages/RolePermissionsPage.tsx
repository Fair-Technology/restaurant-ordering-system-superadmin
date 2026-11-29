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
import { UnsavedChangesDialog } from '../components/ui/UnsavedChangesDialog';
import { useUnsavedGuard } from '../hooks/useUnsavedGuard';
import { WriteOnly, WriteFieldset } from '../auth/WriteOnly';

export function RolePermissionsPage() {
  usePageTitle('Roles');
  const { data, isLoading, isError } = useGetRolePermissionsQuery();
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
    return (
      <div className="glass-card p-12 text-center text-sm text-red-500">Failed to load role permissions.</div>
    );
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
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-indigo-900">Roles &amp; Permissions</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          {data.updatedAt ? `Last changed ${formatDateTime(data.updatedAt)}` : 'No changes yet.'}
        </p>
      </div>

      <ScrollableTableCard>
        <WriteFieldset>
        <div className="hidden sm:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/30">
              <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Permission
              </th>
              <th className="text-center px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Owner
              </th>
              <th className="text-center px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Manager
              </th>
              <th className="text-center px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                Staff
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/20">
            {PERMISSION_ROWS.map((row) => (
              <tr key={row.key} className="hover:bg-white/20 transition-colors">
                <td className="px-6 py-4 font-medium text-gray-900">{row.label}</td>
                <td className="px-6 py-4 text-center">
                  <input type="checkbox" checked disabled className="w-4 h-4" />
                </td>
                <td className="px-6 py-4 text-center">
                  <input
                    type="checkbox"
                    checked={manager.includes(row.key)}
                    onChange={() => toggle('manager', row.key)}
                    className="w-4 h-4"
                  />
                </td>
                <td className="px-6 py-4 text-center">
                  <input
                    type="checkbox"
                    checked={staff.includes(row.key)}
                    onChange={() => toggle('staff', row.key)}
                    className="w-4 h-4"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <ul className="sm:hidden divide-y divide-white/20" data-testid="roles-mobile-list">
          {PERMISSION_ROWS.map((row) => (
            <li key={row.key} className="px-4 py-3">
              <p className="text-sm font-medium text-gray-900 mb-2">{row.label}</p>
              <div className="grid grid-cols-3 gap-2 text-xs text-gray-500">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked disabled className="w-4 h-4" aria-label={`${row.label}: Owner`} />
                  Owner
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={manager.includes(row.key)}
                    onChange={() => toggle('manager', row.key)}
                    className="w-4 h-4"
                    aria-label={`${row.label}: Manager`}
                  />
                  Manager
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={staff.includes(row.key)}
                    onChange={() => toggle('staff', row.key)}
                    className="w-4 h-4"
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
        <div className="glass-card overflow-hidden">
          <div className="px-6 py-4 flex items-center gap-4">
            <button
              onClick={() => { setError(null); setConfirming(true); }}
              disabled={isSaving || !isDirty}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {isSaving ? 'Saving…' : 'Save Changes'}
            </button>
            <UnsavedBadge show={isDirty} />
            {saved && <p className="text-green-600 text-sm">Saved successfully.</p>}
          </div>
        </div>
      </WriteOnly>
    </div>
  );
}
