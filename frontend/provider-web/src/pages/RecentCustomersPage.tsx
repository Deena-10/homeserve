import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ProviderLayout } from '../components/ProviderLayout';
import { fetchRecentCustomers } from '../lib/bookingApi';

export function RecentCustomersPage() {
  const [page, setPage] = useState(0);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['recent-customers', page],
    queryFn: () => fetchRecentCustomers(page, 20),
  });

  return (
    <ProviderLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Recent Customers</h1>
          <p className="mt-1 text-sm text-slate-600">
            Distinct customers you have served on completed jobs.
          </p>
        </div>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading customers...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p>Unable to load recent customers.</p>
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
            No completed jobs yet.
          </div>
        )}

        {data && data.content.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">City</th>
                  <th className="px-4 py-3 font-semibold">Completed Jobs</th>
                  <th className="px-4 py-3 font-semibold">Last Service Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((c) => (
                  <tr key={c.customerId}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {c.customerName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{c.city}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {c.completedJobsCount}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {new Date(c.lastServiceDate).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {data.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs">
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
