import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../components/AdminLayout';
import { fetchGatewayHealth } from '../lib/api';
import { useAuthStore } from '../store/authStore';

export function HomePage() {
  const user = useAuthStore((state) => state.user);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['gateway-health'],
    queryFn: fetchGatewayHealth,
    retry: false,
  });

  return (
    <AdminLayout>
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            HomeServe Platform
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Admin Portal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Review providers, manage the service catalog, and monitor bookings.
          </p>
        </div>

        {user && (
          <section className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h2 className="text-sm font-semibold text-slate-800">
              Signed-in Account
            </h2>
            <p className="mt-2 text-sm text-slate-700">
              {user.name} ({user.email}) - {user.role}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                to="/catalog/categories"
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Manage categories
              </Link>
              <Link
                to="/catalog/services"
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Manage services
              </Link>
              <Link
                to="/providers"
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Review providers
              </Link>
            </div>
          </section>
        )}

        <section className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              Gateway Health
            </h2>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              Refresh
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-700">
            {isLoading && 'Checking gateway status...'}
            {isError && 'Gateway unavailable'}
            {data && `Status: ${data.status}`}
          </p>
        </section>
      </div>
    </AdminLayout>
  );
}
