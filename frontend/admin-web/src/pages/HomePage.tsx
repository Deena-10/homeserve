import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminLayout } from '../components/AdminLayout';
import {
  fetchAdminAuthStats,
  fetchAdminBookingStats,
  fetchAdminProviderStats,
} from '../lib/adminApi';
import { fetchGatewayHealth } from '../lib/api';
import { extractApiErrorMessage } from '../lib/authApi';
import { useAuthStore } from '../store/authStore';

function defaultRange(): { fromDate: string; toDate: string } {
  const end = new Date();
  const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  return {
    fromDate: start.toISOString().slice(0, 10),
    toDate: end.toISOString().slice(0, 10),
  };
}

export function HomePage() {
  const user = useAuthStore((state) => state.user);
  const initialRange = defaultRange();
  const [fromDate, setFromDate] = useState(initialRange.fromDate);
  const [toDate, setToDate] = useState(initialRange.toDate);

  const fromIso = fromDate ? `${fromDate}T00:00:00Z` : undefined;
  const toIso = toDate ? `${toDate}T23:59:59Z` : undefined;

  const healthQuery = useQuery({
    queryKey: ['gateway-health'],
    queryFn: fetchGatewayHealth,
    retry: false,
  });

  const authStatsQuery = useQuery({
    queryKey: ['admin-auth-stats'],
    queryFn: fetchAdminAuthStats,
  });

  const providerStatsQuery = useQuery({
    queryKey: ['admin-provider-stats'],
    queryFn: fetchAdminProviderStats,
  });

  const bookingStatsQuery = useQuery({
    queryKey: ['admin-booking-stats', fromIso, toIso],
    queryFn: () => fetchAdminBookingStats({ from: fromIso, to: toIso }),
  });

  const bookingStats = bookingStatsQuery.data;
  const statusChartData = bookingStats
    ? Object.entries(bookingStats.countsByStatus).map(([status, count]) => ({
        status,
        count,
      }))
    : [];

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              HomeServe Platform
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Admin Portal
            </h1>
            {user && (
              <p className="mt-1 text-sm text-slate-600">
                {user.name} ({user.email}) - {user.role}
              </p>
            )}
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
          </div>
        </div>

        {(authStatsQuery.isError ||
          providerStatsQuery.isError ||
          bookingStatsQuery.isError) && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {extractApiErrorMessage(
              bookingStatsQuery.error ||
                providerStatsQuery.error ||
                authStatsQuery.error,
              'Failed to load dashboard statistics',
            )}
          </div>
        )}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Registered Users
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {authStatsQuery.isLoading
                ? '...'
                : (authStatsQuery.data?.totalUsers ?? 0)}
            </p>
            {authStatsQuery.data && (
              <p className="mt-1 text-xs text-slate-600">
                Active: {authStatsQuery.data.byStatus.ACTIVE ?? 0} | Blocked:{' '}
                {authStatsQuery.data.byStatus.BLOCKED ?? 0}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Providers
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {providerStatsQuery.isLoading
                ? '...'
                : (providerStatsQuery.data?.totalProviders ?? 0)}
            </p>
            {providerStatsQuery.data && (
              <p className="mt-1 text-xs text-slate-600">
                Pending:{' '}
                {providerStatsQuery.data.byVerificationStatus.PENDING ?? 0} |
                Online: {providerStatsQuery.data.onlineCount}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Bookings (Period)
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {bookingStatsQuery.isLoading
                ? '...'
                : (bookingStats?.totalBookings ?? 0)}
            </p>
            {bookingStats && (
              <p className="mt-1 text-xs text-slate-600">
                Completed: {bookingStats.completedCount} | Cancel rate:{' '}
                {Number(bookingStats.cancellationRate).toFixed(1)}%
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Completed Billed Revenue
            </p>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {bookingStatsQuery.isLoading
                ? '...'
                : `INR ${Number(bookingStats?.totalRevenue ?? 0).toFixed(2)}`}
            </p>
            <p className="mt-1 text-xs text-slate-500">Pay on service</p>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              Bookings Per Day
            </h2>
            {bookingStatsQuery.isLoading && (
              <p className="mt-3 text-xs text-slate-600">Loading chart...</p>
            )}
            {bookingStats && bookingStats.bookingsPerDay.length === 0 && (
              <p className="mt-3 text-xs text-slate-600">
                No booking activity in this date range.
              </p>
            )}
            {bookingStats && bookingStats.bookingsPerDay.length > 0 && (
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={bookingStats.bookingsPerDay}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="totalCount"
                      name="Total"
                      fill="#0f172a"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="completedCount"
                      name="Completed"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              Bookings by Status
            </h2>
            {bookingStatsQuery.isLoading && (
              <p className="mt-3 text-xs text-slate-600">Loading chart...</p>
            )}
            {bookingStats && bookingStats.totalBookings === 0 && (
              <p className="mt-3 text-xs text-slate-600">
                No status data in this date range.
              </p>
            )}
            {bookingStats && bookingStats.totalBookings > 0 && (
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={statusChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Bookings"
                      fill="#334155"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">
            Top Completed Services
          </h2>
          {bookingStatsQuery.isLoading && (
            <p className="mt-3 text-xs text-slate-600">Loading chart...</p>
          )}
          {bookingStats && bookingStats.topServices.length === 0 && (
            <p className="mt-3 text-xs text-slate-600">
              No completed services in this date range.
            </p>
          )}
          {bookingStats && bookingStats.topServices.length > 0 && (
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart data={bookingStats.topServices}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="serviceName" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="completedCount"
                      name="Completed"
                      fill="#0f172a"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2 text-xs">
                {bookingStats.topServices.map((svc) => (
                  <li
                    key={svc.serviceId}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <span>
                      <span className="font-semibold text-slate-900">
                        {svc.serviceName}
                      </span>{' '}
                      <span className="text-slate-500">
                        ({svc.categoryName})
                      </span>
                    </span>
                    <span className="font-medium text-slate-800">
                      {svc.completedCount} jobs | INR{' '}
                      {Number(svc.revenue).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap gap-2">
            <Link
              to="/bookings"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Manage bookings
            </Link>
            <Link
              to="/users"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Manage users
            </Link>
            <Link
              to="/providers"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Review providers
            </Link>
            <Link
              to="/catalog/services"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Manage services
            </Link>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-700">
            <span>
              Gateway: {healthQuery.isLoading && 'Checking...'}
              {healthQuery.isError && 'Unavailable'}
              {healthQuery.data && `Status: ${healthQuery.data.status}`}
            </span>
            <button
              type="button"
              onClick={() => {
                void healthQuery.refetch();
              }}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              Refresh
            </button>
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
