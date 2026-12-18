import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminLayout } from '../components/AdminLayout';
import { fetchAdminUsers, updateAdminUserStatus } from '../lib/adminApi';
import { extractApiErrorMessage } from '../lib/authApi';
import { useAuthStore } from '../store/authStore';
import type { AdminUserSummary } from '../types/admin';
import type { AccountStatus, Role } from '../types/auth';

export function UsersPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const [roleFilter, setRoleFilter] = useState<'' | Role>('');
  const [statusFilter, setStatusFilter] = useState<'' | AccountStatus>('');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(0);
  const [pendingTarget, setPendingTarget] = useState<{
    user: AdminUserSummary;
    targetStatus: AccountStatus;
  } | null>(null);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users', roleFilter, statusFilter, searchText, page],
    queryFn: () =>
      fetchAdminUsers({
        role: roleFilter,
        status: statusFilter,
        q: searchText,
        page,
        size: 15,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      userId,
      targetStatus,
      actionReason,
    }: {
      userId: string;
      targetStatus: AccountStatus;
      actionReason: string;
    }) =>
      updateAdminUserStatus(userId, {
        status: targetStatus,
        reason: actionReason.trim() || undefined,
      }),
    onSuccess: async () => {
      setActionError(null);
      setPendingTarget(null);
      setReason('');
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-auth-stats'] });
    },
    onError: (error) => {
      setActionError(
        extractApiErrorMessage(error, 'Failed to update user status'),
      );
    },
  });

  const users = usersQuery.data?.content ?? [];
  const totalPages = usersQuery.data?.totalPages ?? 0;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Users</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search registered accounts and block or unblock access.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-slate-600">
              Role
              <select
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value as '' | Role);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="">All roles</option>
                <option value="CUSTOMER">Customer</option>
                <option value="PROVIDER">Provider</option>
                <option value="ADMIN">Admin</option>
              </select>
            </label>
            <label className="text-xs text-slate-600">
              Status
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as '' | AccountStatus);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="BLOCKED">Blocked</option>
              </select>
            </label>
            <label className="text-xs text-slate-600">
              Search (name or email)
              <input
                type="text"
                value={searchText}
                placeholder="Search user..."
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
          </div>
        </section>

        {actionError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {actionError}
          </div>
        )}

        {pendingTarget && (
          <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              Confirm{' '}
              {pendingTarget.targetStatus === 'BLOCKED' ? 'Block' : 'Unblock'}:{' '}
              {pendingTarget.user.name} ({pendingTarget.user.email})
            </h2>
            <p className="mt-1 text-xs text-slate-700">
              {pendingTarget.targetStatus === 'BLOCKED'
                ? 'Blocking revokes active refresh tokens and prevents new sign-ins.'
                : 'Unblocking restores sign-in access for this account.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={
                  pendingTarget.targetStatus === 'BLOCKED'
                    ? 'Reason for blocking (required)'
                    : 'Reason for unblocking (optional)'
                }
                className="min-w-[240px] flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                disabled={
                  statusMutation.isPending ||
                  (pendingTarget.targetStatus === 'BLOCKED' &&
                    reason.trim().length < 3)
                }
                onClick={() =>
                  statusMutation.mutate({
                    userId: pendingTarget.user.id,
                    targetStatus: pendingTarget.targetStatus,
                    actionReason: reason,
                  })
                }
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {statusMutation.isPending ? 'Updating...' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingTarget(null);
                  setReason('');
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </section>
        )}

        {usersQuery.isLoading && (
          <p className="text-sm text-slate-600">Loading users...</p>
        )}

        {usersQuery.isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {extractApiErrorMessage(usersQuery.error, 'Failed to load users')}
          </div>
        )}

        {!usersQuery.isLoading && !usersQuery.isError && users.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
            No users matched your filters.
          </div>
        )}

        {users.length > 0 && (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Reason</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {users.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    const isAdmin = u.role === 'ADMIN';
                    const isProtected = isSelf || isAdmin;
                    const nextStatus: AccountStatus =
                      u.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';

                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {u.name}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{u.email}</td>
                        <td className="px-4 py-3 text-slate-700">{u.role}</td>
                        <td className="px-4 py-3">
                          <span
                            className={
                              u.status === 'BLOCKED'
                                ? 'rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-700'
                                : 'rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700'
                            }
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {u.statusReason ?? '-'}
                        </td>
                        <td className="px-4 py-3">
                          {isProtected ? (
                            <span className="text-slate-400">Protected</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setActionError(null);
                                setReason('');
                                setPendingTarget({
                                  user: u,
                                  targetStatus: nextStatus,
                                });
                              }}
                              className={
                                u.status === 'ACTIVE'
                                  ? 'rounded-md border border-red-300 px-2.5 py-1 font-medium text-red-700 hover:bg-red-50'
                                  : 'rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100'
                              }
                            >
                              {u.status === 'ACTIVE' ? 'Block' : 'Unblock'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {page + 1} of {Math.max(totalPages, 1)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(p - 1, 0))}
                  className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md border border-slate-300 px-3 py-1 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </AdminLayout>
  );
}
