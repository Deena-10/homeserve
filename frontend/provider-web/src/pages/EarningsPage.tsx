import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProviderLayout } from '../components/ProviderLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import { fetchProviderEarnings } from '../lib/bookingApi';
import type { EarningsGroupBy } from '../types/booking';

function defaultDateRange(): { fromDate: string; toDate: string } {
  const end = new Date();
  const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  return {
    fromDate: start.toISOString().slice(0, 10),
    toDate: end.toISOString().slice(0, 10),
  };
}

export function EarningsPage() {
  const initialRange = defaultDateRange();
  const [fromDate, setFromDate] = useState(initialRange.fromDate);
  const [toDate, setToDate] = useState(initialRange.toDate);
  const [groupBy, setGroupBy] = useState<EarningsGroupBy>('day');

  const fromIso = fromDate ? `${fromDate}T00:00:00Z` : undefined;
  const toIso = toDate ? `${toDate}T23:59:59Z` : undefined;

  const earningsQuery = useQuery({
    queryKey: ['provider-earnings', fromIso, toIso, groupBy],
    queryFn: () =>
      fetchProviderEarnings({
        from: fromIso,
        to: toIso,
        groupBy,
      }),
  });

  const data = earningsQuery.data;
  const maxSeriesAmount =
    data && data.series.length > 0
      ? Math.max(...data.series.map((p) => Number(p.billedAmount)), 1)
      : 1;

  return (
    <ProviderLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Earnings</h1>
            <p className="mt-1 text-sm text-slate-600">
              {data?.billingLabel ??
                'Pay on service (billed amount before any commission)'}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-slate-600">
              From
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="mt-1 block rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="text-xs text-slate-600">
              To
              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className="mt-1 block rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="text-xs text-slate-600">
              Group by
              <select
                value={groupBy}
                onChange={(event) =>
                  setGroupBy(event.target.value as EarningsGroupBy)
                }
                className="mt-1 block rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
          </div>
        </div>

        {earningsQuery.isLoading && (
          <p className="text-sm text-slate-600">Loading earnings...</p>
        )}

        {earningsQuery.isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {extractApiErrorMessage(
              earningsQuery.error,
              'Failed to load earnings',
            )}
          </div>
        )}

        {data && (
          <>
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Total billed amount
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  INR {Number(data.totalBilledAmount).toFixed(2)}
                </p>
                <p className="mt-1 text-xs text-slate-500">Pay on service</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Completed jobs
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {data.completedJobCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Average billed per job
                </p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  INR {Number(data.averagePerJob).toFixed(2)}
                </p>
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">
                Billed Amount by {data.groupBy}
              </h2>
              {data.series.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">
                  No completed jobs in this date range.
                </p>
              ) : (
                <div
                  className="mt-4 space-y-3"
                  role="region"
                  aria-label="Earnings chart"
                >
                  {data.series.map((point) => {
                    const widthPct = Math.max(
                      Math.round(
                        (Number(point.billedAmount) / maxSeriesAmount) * 100,
                      ),
                      4,
                    );
                    return (
                      <div key={point.period} className="space-y-1">
                        <div className="flex items-center justify-between text-xs text-slate-700">
                          <span className="font-medium">{point.period}</span>
                          <span>
                            INR {Number(point.billedAmount).toFixed(2)} (
                            {point.jobCount}{' '}
                            {point.jobCount === 1 ? 'job' : 'jobs'})
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-slate-900"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">
                Completed Jobs
              </h2>
              {data.jobs.length === 0 ? (
                <p className="mt-3 text-sm text-slate-600">
                  Completed jobs with invoices will appear here.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4 font-semibold">Service</th>
                        <th className="py-2 pr-4 font-semibold">Customer</th>
                        <th className="py-2 pr-4 font-semibold">Completed</th>
                        <th className="py-2 pr-4 font-semibold">
                          Billed Amount
                        </th>
                        <th className="py-2 font-semibold">Invoice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.jobs.map((job) => (
                        <tr key={job.bookingId}>
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            <Link
                              to={`/jobs/${job.bookingId}`}
                              className="hover:underline"
                            >
                              {job.serviceName}
                            </Link>
                          </td>
                          <td className="py-3 pr-4 text-slate-700">
                            {job.customerName}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {new Date(job.completedAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            INR {Number(job.billedAmount).toFixed(2)}
                          </td>
                          <td className="py-3">
                            <Link
                              to={`/jobs/${job.bookingId}/invoice`}
                              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {job.invoiceNumber ?? 'View invoice'}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </ProviderLayout>
  );
}
