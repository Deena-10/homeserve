import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchMyBookings } from '../lib/bookingApi';
import { useAuthStore } from '../store/authStore';

export function RecentServicesSection() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const user = useAuthStore((state) => state.user);
  const isCustomer = Boolean(
    accessToken && refreshToken && user?.role === 'CUSTOMER',
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ['recent-completed-bookings'],
    queryFn: () =>
      fetchMyBookings({ statuses: ['COMPLETED'], page: 0, size: 3 }),
    enabled: isCustomer,
    retry: false,
  });

  if (!isCustomer) {
    return null;
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Recent Services
          </h2>
          <p className="text-xs text-slate-600">
            Your last 3 completed bookings.
          </p>
        </div>
        <Link
          to="/bookings"
          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          View all bookings
        </Link>
      </div>

      {isLoading && (
        <p className="mt-3 text-sm text-slate-600">
          Loading recent services...
        </p>
      )}
      {isError && (
        <p className="mt-3 text-sm text-red-700">
          Could not load recent completed services.
        </p>
      )}
      {data && data.content.length === 0 && (
        <p className="mt-3 text-sm text-slate-600">
          No completed services yet.
        </p>
      )}
      {data && data.content.length > 0 && (
        <ul className="mt-3 space-y-2">
          {data.content.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  {item.serviceName}
                </p>
                <p className="text-slate-600">
                  {item.categoryName} -{' '}
                  {new Date(item.scheduledStart).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  to={`/bookings/${item.id}/invoice`}
                  className="font-medium text-slate-700 underline hover:text-slate-900"
                >
                  Invoice
                </Link>
                <Link
                  to={`/bookings/${item.id}`}
                  className="font-medium text-slate-900 underline hover:text-slate-700"
                >
                  Details
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
