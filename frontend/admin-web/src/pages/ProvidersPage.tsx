import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminLayout } from '../components/AdminLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  downloadAdminProviderDocument,
  fetchAdminProviderDetail,
  fetchAdminProviders,
  verifyAdminProvider,
} from '../lib/providerApi';
import type {
  VerificationStatus,
  VerifyProviderPayload,
} from '../types/provider';

export function ProvidersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'ALL' | VerificationStatus>(
    'PENDING',
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [remarks, setRemarks] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const {
    data: providersPage,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['admin-providers', statusFilter],
    queryFn: () =>
      fetchAdminProviders(
        statusFilter === 'ALL' ? undefined : statusFilter,
        0,
        20,
      ),
  });

  const {
    data: detail,
    isLoading: detailLoading,
    isError: detailError,
  } = useQuery({
    queryKey: ['admin-provider-detail', selectedId],
    queryFn: () => fetchAdminProviderDetail(selectedId ?? ''),
    enabled: Boolean(selectedId),
  });

  const verifyMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: VerifyProviderPayload;
    }) => verifyAdminProvider(id, payload),
    onSuccess: async (updated) => {
      setActionError(null);
      setActionSuccess(
        `Provider ${updated.displayName} updated to ${updated.verificationStatus}.`,
      );
      setRemarks('');
      await queryClient.invalidateQueries({ queryKey: ['admin-providers'] });
      await queryClient.invalidateQueries({
        queryKey: ['admin-provider-detail', updated.id],
      });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(
        extractApiErrorMessage(err, 'Unable to update verification status'),
      );
    },
  });

  const handleDecision = (status: VerifyProviderPayload['status']) => {
    if (!detail) {
      return;
    }
    setActionError(null);
    setActionSuccess(null);
    verifyMutation.mutate({
      id: detail.id,
      payload: {
        status,
        remarks: remarks.trim() === '' ? null : remarks.trim(),
      },
    });
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Provider Approvals
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review provider profiles and verification documents, then approve
              or reject applications.
            </p>
          </div>
          <select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'ALL' | VerificationStatus);
              setSelectedId(null);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="ALL">All statuses</option>
          </select>
        </div>

        {actionSuccess && (
          <p
            role="status"
            className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
          >
            {actionSuccess}
          </p>
        )}

        {actionError && (
          <p
            role="alert"
            className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {actionError}
          </p>
        )}

        {isLoading && (
          <p className="text-sm text-slate-600">Loading providers...</p>
        )}

        {isError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">Unable to load providers.</p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-2 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              Retry
            </button>
          </div>
        )}

        {providersPage && providersPage.content.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">
              No providers match this status filter.
            </p>
          </div>
        )}

        {providersPage && providersPage.content.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">City</th>
                  <th className="px-4 py-3 font-semibold">Experience</th>
                  <th className="px-4 py-3 font-semibold">Services</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {providersPage.content.map((provider) => (
                  <tr key={provider.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {provider.displayName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {provider.city}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {provider.experienceYears} yrs
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {provider.services.length > 0
                        ? provider.services.map((s) => s.serviceName).join(', ')
                        : 'None'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      <span>{provider.verificationStatus}</span>
                      {provider.resubmitted && (
                        <span className="ml-2 inline-block rounded bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                          Resubmitted
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(provider.id);
                          setActionError(null);
                          setActionSuccess(null);
                        }}
                        className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedId && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            {detailLoading && (
              <p className="text-sm text-slate-600">
                Loading provider details...
              </p>
            )}
            {detailError && (
              <p className="text-sm text-red-600">
                Unable to load provider details.
              </p>
            )}
            {detail && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {detail.displayName}
                    </h2>
                    <p className="text-xs text-slate-600">
                      {detail.city} - {detail.experienceYears} yrs experience -
                      Radius {detail.serviceRadiusKm} km - Status:{' '}
                      {detail.verificationStatus}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
                  >
                    Close
                  </button>
                </div>

                {detail.bio && (
                  <p className="text-sm text-slate-700">{detail.bio}</p>
                )}

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Offered Services ({detail.services.length})
                  </h3>
                  {detail.services.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500">
                      No offered services configured yet.
                    </p>
                  ) : (
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-700">
                      {detail.services.map((s) => (
                        <li key={s.serviceId}>
                          {s.serviceName}
                          {s.categoryName ? ` (${s.categoryName})` : ''}
                          {s.customPrice != null
                            ? ` - Custom INR ${Number(s.customPrice).toFixed(2)}`
                            : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Uploaded Documents ({detail.documents.length})
                  </h3>
                  {detail.documents.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500">
                      No documents uploaded.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
                      {detail.documents.map((doc) => (
                        <li
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-800">
                              {doc.docType}
                            </span>
                            <span className="text-slate-700">
                              {doc.originalName} (
                              {Math.ceil(doc.sizeBytes / 1024)} KB)
                            </span>
                            <span className="rounded bg-slate-200 px-2 py-0.5 font-medium text-slate-700">
                              {doc.status}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void downloadAdminProviderDocument(
                                detail.id,
                                doc.id,
                                doc.originalName,
                              );
                            }}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Download document
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Verification History ({detail.verificationHistory.length})
                  </h3>
                  {detail.verificationHistory.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-500">
                      No verification events recorded yet.
                    </p>
                  ) : (
                    <ol className="mt-2 space-y-2 rounded-lg border border-slate-200 p-3 text-xs">
                      {detail.verificationHistory.map((ev) => (
                        <li
                          key={ev.id}
                          className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">
                              {ev.fromStatus
                                ? `${ev.fromStatus} -> ${ev.toStatus}`
                                : `SUBMITTED -> ${ev.toStatus}`}
                            </span>
                            {ev.remarks && (
                              <span className="ml-2 text-slate-700">
                                - {ev.remarks}
                              </span>
                            )}
                          </div>
                          <span className="text-slate-500">
                            {new Date(ev.createdAt).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {(() => {
                  const checklist = [
                    {
                      key: 'displayName',
                      label: 'Display name completed',
                      met: Boolean(detail.displayName?.trim()),
                    },
                    {
                      key: 'city',
                      label: 'City provided',
                      met: Boolean(detail.city?.trim()),
                    },
                    {
                      key: 'bio',
                      label: 'Bio completed',
                      met: Boolean(detail.bio?.trim()),
                    },
                    {
                      key: 'services',
                      label: 'At least one offered service selected',
                      met: detail.services.length > 0,
                    },
                    {
                      key: 'idProof',
                      label: 'ID proof (ID_PROOF) uploaded',
                      met: detail.documents.some(
                        (doc) => doc.docType === 'ID_PROOF',
                      ),
                    },
                  ];
                  const missing = checklist.filter((item) => !item.met);

                  return (
                    <div className="border-t border-slate-200 pt-4">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Approval Checklist
                      </h3>
                      <ul
                        aria-label="Approval checklist"
                        className="mt-2 space-y-1 text-xs"
                      >
                        {checklist.map((item) => (
                          <li
                            key={item.key}
                            className="flex items-center gap-2 text-slate-700"
                          >
                            {item.met ? (
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 16 16"
                                className="h-4 w-4 text-emerald-700"
                                fill="currentColor"
                              >
                                <path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 1 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z" />
                              </svg>
                            ) : (
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 16 16"
                                className="h-4 w-4 text-red-600"
                                fill="currentColor"
                              >
                                <path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.22 3.22a.75.75 0 1 1-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 0 1-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" />
                              </svg>
                            )}
                            <span
                              className={
                                item.met
                                  ? 'font-medium text-emerald-800'
                                  : 'font-medium text-red-700'
                              }
                            >
                              {item.label} ({item.met ? 'Complete' : 'Missing'})
                            </span>
                          </li>
                        ))}
                      </ul>

                      {missing.length > 0 && (
                        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
                          Cannot approve yet. Missing:{' '}
                          {missing.map((m) => m.label).join(', ')}.
                        </p>
                      )}

                      {actionError && (
                        <p
                          role="alert"
                          className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
                        >
                          {actionError}
                        </p>
                      )}

                      <label
                        htmlFor="admin-verify-remarks"
                        className="mt-3 block text-sm font-medium text-slate-700"
                      >
                        Verification remarks
                      </label>
                      <input
                        id="admin-verify-remarks"
                        type="text"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        placeholder="Required when rejecting or suspending"
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                      />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={
                            verifyMutation.isPending || missing.length > 0
                          }
                          onClick={() => handleDecision('APPROVED')}
                          className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={verifyMutation.isPending}
                          onClick={() => handleDecision('REJECTED')}
                          className="rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={verifyMutation.isPending}
                          onClick={() => handleDecision('SUSPENDED')}
                          className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          Suspend
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </section>
        )}
      </div>
    </AdminLayout>
  );
}
