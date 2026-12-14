import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProviderLayout } from '../components/ProviderLayout';
import { fetchGatewayHealth } from '../lib/api';
import { fetchMyProviderProfile } from '../lib/providerApi';
import { useAuthStore } from '../store/authStore';

export function HomePage() {
  const user = useAuthStore((state) => state.user);

  const { data: profile } = useQuery({
    queryKey: ['my-provider-profile'],
    queryFn: fetchMyProviderProfile,
    retry: false,
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['gateway-health'],
    queryFn: fetchGatewayHealth,
    retry: false,
  });

  return (
    <ProviderLayout>
      <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            HomeServe Platform
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Provider Portal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage your profile, offered services, availability, and jobs.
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
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Link
                to="/onboarding"
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
              >
                {profile ? 'Manage onboarding & profile' : 'Start onboarding'}
              </Link>
              {profile && (
                <span className="text-xs font-medium text-slate-700">
                  Verification: {profile.verificationStatus}
                </span>
              )}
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
    </ProviderLayout>
  );
}
