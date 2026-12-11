import { useQuery } from '@tanstack/react-query';
import { fetchGatewayHealth } from '../lib/api';

export function HomePage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['gateway-health'],
    queryFn: fetchGatewayHealth,
    retry: false,
  });

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900">
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          HomeServe Platform
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Customer Portal
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Browse home services, book verified providers, and track your
          requests.
        </p>

        <section className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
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
    </main>
  );
}
