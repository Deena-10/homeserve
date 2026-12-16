import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import { fetchMyBookings } from '../lib/bookingApi';
import type { BookingStatus } from '../types/booking';

type TabKey = 'upcoming' | 'in_progress' | 'completed' | 'cancelled';

const TABS: Array<{
  key: TabKey;
  label: string;
  statuses: BookingStatus[];
}> = [
  { key: 'upcoming', label: 'Upcoming', statuses: ['REQUESTED', 'ACCEPTED'] },
  {
    key: 'in_progress',
    label: 'In progress',
    statuses: ['PROVIDER_ON_THE_WAY', 'IN_PROGRESS'],
  },
  { key: 'completed', label: 'Completed', statuses: ['COMPLETED'] },
  {
    key: 'cancelled',
    label: 'Cancelled',
    statuses: ['CANCELLED', 'EXPIRED'],
  },
];

export function BookingsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [page, setPage] = useState(0);

  const currentTab = TABS.find((t) => t.key === activeTab) ?? TABS[0];

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['my-bookings', activeTab, page],
    queryFn: () =>
      fetchMyBookings({ statuses: currentTab.statuses, page, size: 10 }),
  });

  const handleTabChange = (next: TabKey) => {
    setActiveTab(next);
    setPage(0);
  };

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">My Bookings</h1>
            <p className="mt-1 text-sm text-slate-600">
              Track your service requests, view completion codes, and review
              past jobs.
            </p>
          </div>
          <Link
            to="/services"
            className="rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"
          >
            Book a service
          </Link>
        </div>

        <div
          role="tablist"
          aria-label="Booking status"
          className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
        >
          {TABS.map((tab) => {
            const active = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.key)}
                className={
                  active
                    ? 'rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white'
                    : 'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100'
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading bookings...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p>Unable to load bookings right now.</p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        )}

        {data && data.content.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <p className="text-sm text-slate-600">
              No bookings in {currentTab.label.toLowerCase()}.
            </p>
          </div>
        )}

        {data && data.content.length > 0 && (
          <div className="space-y-3">
            {data.content.map((booking) => (
              <article
                key={booking.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {booking.categoryName}
                    </p>
                    <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                      {booking.serviceName}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Scheduled:{' '}
                      {new Date(booking.scheduledStart).toLocaleString()} -{' '}
                      {booking.city}
                    </p>
                    {booking.providerName && (
                      <p className="mt-0.5 text-xs text-slate-600">
                        Provider: {booking.providerName}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                      {booking.status}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      INR{' '}
                      {Number(
                        booking.finalPrice ?? booking.estimatedPrice,
                      ).toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-xs">
                  <Link
                    to={`/bookings/${booking.id}`}
                    className="font-medium text-slate-900 underline hover:text-slate-700"
                  >
                    View details
                  </Link>
                  {booking.status === 'COMPLETED' && (
                    <Link
                      to={`/bookings/${booking.id}/invoice`}
                      className="font-medium text-slate-700 underline hover:text-slate-900"
                    >
                      View invoice
                    </Link>
                  )}
                </div>
              </article>
            ))}

            {data.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs text-slate-700">
                <button
                  type="button"
                  disabled={page <= 0}
                  onClick={() => setPage((p) => Math.max(p - 1, 0))}
                  className="rounded-md border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-50"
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
                  className="rounded-md border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
