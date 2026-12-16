import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProviderLayout } from '../components/ProviderLayout';
import { fetchProviderBookings } from '../lib/bookingApi';
import type { BookingStatus } from '../types/booking';

type HistoryFilter = 'ALL' | 'COMPLETED' | 'CANCELLED';

const FILTER_STATUSES: Record<HistoryFilter, BookingStatus[]> = {
  ALL: ['COMPLETED', 'CANCELLED'],
  COMPLETED: ['COMPLETED'],
  CANCELLED: ['CANCELLED'],
};

export function JobHistoryPage() {
  const [filter, setFilter] = useState<HistoryFilter>('ALL');
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['provider-history', filter, page],
    queryFn: () =>
      fetchProviderBookings({
        statuses: FILTER_STATUSES[filter],
        page,
        size: 10,
      }),
  });

  return (
    <ProviderLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Job History</h1>
            <p className="mt-1 text-sm text-slate-600">
              Completed and cancelled jobs assigned to your account.
            </p>
          </div>
          <select
            aria-label="Filter job history"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value as HistoryFilter);
              setPage(0);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">All completed and cancelled</option>
            <option value="COMPLETED">Completed only</option>
            <option value="CANCELLED">Cancelled only</option>
          </select>
        </div>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading job history...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p>Unable to load job history.</p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-2 rounded border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {data && data.content.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
            No jobs match the selected filter.
          </div>
        )}

        {data && data.content.length > 0 && (
          <div className="space-y-3">
            {data.content.map((job) => (
              <article
                key={job.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium uppercase text-slate-500">
                      {job.categoryName}
                    </p>
                    <h2 className="text-base font-semibold text-slate-900">
                      {job.serviceName}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Customer: {job.customerName} - {job.city} -{' '}
                      {new Date(job.scheduledStart).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                      {job.status}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      INR{' '}
                      {Number(job.finalPrice ?? job.estimatedPrice).toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-xs">
                  <Link
                    to={`/jobs/${job.id}`}
                    className="font-medium text-slate-900 underline"
                  >
                    View job
                  </Link>
                  {job.status === 'COMPLETED' && (
                    <Link
                      to={`/jobs/${job.id}/invoice`}
                      className="font-medium text-slate-700 underline"
                    >
                      View invoice
                    </Link>
                  )}
                </div>
              </article>
            ))}

            {data.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
                <button
                  type="button"
                  disabled={page <= 0}
                  onClick={() => setPage((p) => Math.max(p - 1, 0))}
                  className="rounded border border-slate-300 px-3 py-1 disabled:opacity-50"
                >
                  Previous
                </button>
                <span>
                  Page {data.page + 1} of {data.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border border-slate-300 px-3 py-1 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </ProviderLayout>
  );
}
