import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AdminLayout } from '../components/AdminLayout';
import {
  assignBookingProvider,
  cancelAdminBooking,
  fetchAdminBookingDetail,
  fetchAdminBookings,
  fetchEligibleProviders,
} from '../lib/adminApi';
import { extractApiErrorMessage } from '../lib/authApi';
import type { BookingStatus } from '../types/admin';

const STATUS_OPTIONS: Array<{ value: '' | BookingStatus; label: string }> = [
  { value: '', label: 'All statuses' },
  { value: 'REQUESTED', label: 'Requested' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'PROVIDER_ON_THE_WAY', label: 'On the way' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
];

export function BookingsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'' | BookingStatus>('');
  const [cityFilter, setCityFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(0);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null,
  );
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: [
      'admin-bookings',
      statusFilter,
      cityFilter,
      searchText,
      fromDate,
      toDate,
      page,
    ],
    queryFn: () =>
      fetchAdminBookings({
        status: statusFilter,
        city: cityFilter,
        q: searchText,
        from: fromDate ? `${fromDate}T00:00:00Z` : undefined,
        to: toDate ? `${toDate}T23:59:59Z` : undefined,
        page,
        size: 10,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ['admin-booking-detail', selectedBookingId],
    queryFn: () => fetchAdminBookingDetail(selectedBookingId!),
    enabled: Boolean(selectedBookingId),
  });

  const detail = detailQuery.data;
  const canAssign =
    detail?.status === 'REQUESTED' || detail?.status === 'ACCEPTED';
  const canCancel =
    detail?.status === 'REQUESTED' ||
    detail?.status === 'ACCEPTED' ||
    detail?.status === 'PROVIDER_ON_THE_WAY';

  const eligibleQuery = useQuery({
    queryKey: [
      'admin-eligible-providers',
      detail?.id,
      detail?.serviceId,
      detail?.city,
    ],
    queryFn: () => fetchEligibleProviders(detail!.serviceId, detail!.city),
    enabled: Boolean(detail && canAssign),
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      assignBookingProvider(selectedBookingId!, {
        providerId: selectedProviderId,
        reason: assignReason.trim(),
      }),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess('Provider assignment saved.');
      setAssignReason('');
      setSelectedProviderId('');
      await queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      await queryClient.invalidateQueries({
        queryKey: ['admin-booking-detail', selectedBookingId],
      });
    },
    onError: (error) => {
      setActionSuccess(null);
      setActionError(
        extractApiErrorMessage(error, 'Unable to assign provider'),
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      cancelAdminBooking(selectedBookingId!, cancelReason.trim()),
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess('Booking cancelled.');
      setCancelReason('');
      await queryClient.invalidateQueries({ queryKey: ['admin-bookings'] });
      await queryClient.invalidateQueries({
        queryKey: ['admin-booking-detail', selectedBookingId],
      });
    },
    onError: (error) => {
      setActionSuccess(null);
      setActionError(extractApiErrorMessage(error, 'Unable to cancel booking'));
    },
  });

  const bookings = listQuery.data?.content ?? [];
  const totalPages = listQuery.data?.totalPages ?? 0;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">All Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Search bookings, inspect full timelines, assign eligible providers,
            or cancel active requests.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 sm:grid-cols-5">
            <label className="text-xs text-slate-600">
              Status
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as '' | BookingStatus);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-600">
              City
              <input
                type="text"
                value={cityFilter}
                placeholder="Coimbatore"
                onChange={(event) => {
                  setCityFilter(event.target.value);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="text-xs text-slate-600">
              Search (ID or customer)
              <input
                type="text"
                value={searchText}
                placeholder="Name or booking UUID"
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="text-xs text-slate-600">
              From date
              <input
                type="date"
                value={fromDate}
                onChange={(event) => {
                  setFromDate(event.target.value);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="text-xs text-slate-600">
              To date
              <input
                type="date"
                value={toDate}
                onChange={(event) => {
                  setToDate(event.target.value);
                  setPage(0);
                }}
                className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
          </div>
        </section>

        {listQuery.isLoading && (
          <p className="text-sm text-slate-600">Loading bookings...</p>
        )}

        {listQuery.isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {extractApiErrorMessage(listQuery.error, 'Failed to load bookings')}
          </div>
        )}

        {!listQuery.isLoading &&
          !listQuery.isError &&
          bookings.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No bookings matched your filters.
            </div>
          )}

        {bookings.length > 0 && (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Service</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Provider</th>
                    <th className="px-4 py-3 font-semibold">City</th>
                    <th className="px-4 py-3 font-semibold">Scheduled</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {bookings.map((booking) => (
                    <tr key={booking.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {booking.serviceName}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {booking.customerName}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {booking.providerName ?? 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {booking.city}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {new Date(booking.scheduledStart).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          {booking.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBookingId(booking.id);
                            setActionError(null);
                            setActionSuccess(null);
                            setSelectedProviderId('');
                            setAssignReason('');
                            setCancelReason('');
                          }}
                          className="rounded-md border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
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

        {selectedBookingId && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                Booking Detail
              </h2>
              <button
                type="button"
                onClick={() => setSelectedBookingId(null)}
                className="rounded-md border border-slate-300 px-3 py-1 text-xs text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            {actionError && (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {actionError}
              </div>
            )}
            {actionSuccess && (
              <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {actionSuccess}
              </div>
            )}

            {detailQuery.isLoading && (
              <p className="mt-3 text-sm text-slate-600">Loading detail...</p>
            )}
            {detailQuery.isError && (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {extractApiErrorMessage(
                  detailQuery.error,
                  'Failed to load booking detail',
                )}
              </div>
            )}

            {detail && (
              <div className="mt-4 space-y-5">
                <div className="grid gap-4 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {detail.serviceName} ({detail.categoryName})
                    </p>
                    <p className="mt-1 text-slate-600">ID: {detail.id}</p>
                    <p className="mt-1 text-slate-600">
                      Status: {detail.status}
                    </p>
                    <p className="mt-1 text-slate-600">
                      Price: INR{' '}
                      {Number(
                        detail.finalPrice ?? detail.estimatedPrice,
                      ).toFixed(2)}{' '}
                      ({detail.priceType})
                    </p>
                    <p className="mt-1 text-slate-600">
                      Description: {detail.problemDescription}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">
                      Customer: {detail.customerName}
                    </p>
                    {detail.customerPhone && (
                      <p className="mt-1 text-slate-600">
                        Phone: {detail.customerPhone}
                      </p>
                    )}
                    <p className="mt-1 text-slate-600">
                      Provider: {detail.providerName ?? 'Unassigned'}
                    </p>
                    <p className="mt-1 text-slate-600">
                      Address: {detail.addressSnapshot.line1},{' '}
                      {detail.addressSnapshot.city},{' '}
                      {detail.addressSnapshot.state}{' '}
                      {detail.addressSnapshot.pincode}
                    </p>
                  </div>
                </div>

                {detail.invoice && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    Invoice {detail.invoice.invoiceNumber} - Total INR{' '}
                    {Number(detail.invoice.totalAmount).toFixed(2)} (
                    {detail.invoice.paymentNote})
                  </div>
                )}

                {detail.review && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    Customer rating: {detail.review.rating}/5
                    {detail.review.comment
                      ? ` - "${detail.review.comment}"`
                      : ''}
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Status History
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                    {detail.history.map((item) => (
                      <li
                        key={item.id}
                        className="rounded border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <span className="font-medium">
                          {item.fromStatus ? `${item.fromStatus} -> ` : ''}
                          {item.toStatus}
                        </span>{' '}
                        - {new Date(item.changedAt).toLocaleString()}
                        {item.note ? ` (${item.note})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>

                {canAssign && (
                  <div className="rounded-lg border border-slate-200 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      {detail.providerId
                        ? 'Reassign Provider'
                        : 'Assign Provider'}
                    </h3>
                    {eligibleQuery.isLoading && (
                      <p className="mt-2 text-xs text-slate-600">
                        Loading eligible providers...
                      </p>
                    )}
                    {eligibleQuery.isError && (
                      <p className="mt-2 text-xs text-red-700">
                        Could not load eligible providers.
                      </p>
                    )}
                    {eligibleQuery.data && (
                      <div className="mt-3 space-y-3">
                        <label className="block text-xs text-slate-600">
                          Eligible APPROVED providers in {detail.city}
                          <select
                            value={selectedProviderId}
                            onChange={(event) =>
                              setSelectedProviderId(event.target.value)
                            }
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          >
                            <option value="">Select provider</option>
                            {eligibleQuery.data.content.map((prov) => (
                              <option
                                key={prov.id}
                                value={prov.id}
                                disabled={prov.id === detail.providerId}
                              >
                                {prov.displayName} ({prov.city}) -{' '}
                                {prov.online ? 'Online' : 'Offline'}
                                {prov.id === detail.providerId
                                  ? ' (Current)'
                                  : ''}
                              </option>
                            ))}
                          </select>
                        </label>
                        {eligibleQuery.data.content.length === 0 && (
                          <p className="text-xs text-amber-700">
                            No APPROVED providers offer this service in{' '}
                            {detail.city}.
                          </p>
                        )}
                        <label className="block text-xs text-slate-600">
                          Assignment reason (min 3 chars)
                          <input
                            type="text"
                            value={assignReason}
                            onChange={(event) =>
                              setAssignReason(event.target.value)
                            }
                            placeholder="Reason for assigning or reassigning"
                            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={
                            assignMutation.isPending ||
                            !selectedProviderId ||
                            assignReason.trim().length < 3
                          }
                          onClick={() => assignMutation.mutate()}
                          className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                        >
                          {assignMutation.isPending
                            ? 'Saving...'
                            : 'Save Assignment'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {canCancel && (
                  <div className="rounded-lg border border-red-200 bg-red-50/40 p-4">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Cancel Booking
                    </h3>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(event) =>
                          setCancelReason(event.target.value)
                        }
                        placeholder="Cancellation reason (min 3 chars)"
                        className="min-w-[240px] flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        disabled={
                          cancelMutation.isPending ||
                          cancelReason.trim().length < 3
                        }
                        onClick={() => cancelMutation.mutate()}
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {cancelMutation.isPending
                          ? 'Cancelling...'
                          : 'Cancel Booking'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </AdminLayout>
  );
}
