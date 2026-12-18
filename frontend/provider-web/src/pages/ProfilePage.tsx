import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ProviderLayout } from '../components/ProviderLayout';
import { ChangePasswordSection } from '../components/ChangePasswordSection';
import {
  fetchMyAccountProfile,
  fetchMyProviderProfile,
} from '../lib/providerApi';

export function ProfilePage() {
  const {
    data: account,
    isLoading: accountLoading,
    isError: accountError,
    refetch: refetchAccount,
  } = useQuery({
    queryKey: ['my-account-profile'],
    queryFn: fetchMyAccountProfile,
  });

  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ['my-provider-profile'],
    queryFn: fetchMyProviderProfile,
    retry: false,
  });

  return (
    <ProviderLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Profile</h1>
          <p className="mt-1 text-sm text-slate-600">
            View your account details, business summary, offered services, and
            verification status.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Account Details
          </h2>
          {accountLoading && (
            <p className="mt-3 text-sm text-slate-600">
              Loading account details...
            </p>
          )}
          {accountError && (
            <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3">
              <p className="text-xs text-red-700">
                Unable to load account details.
              </p>
              <button
                type="button"
                onClick={() => {
                  void refetchAccount();
                }}
                className="mt-2 rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white"
              >
                Retry
              </button>
            </div>
          )}
          {account && (
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Name
                </dt>
                <dd className="mt-1 text-slate-900">{account.name}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Email
                </dt>
                <dd className="mt-1 text-slate-900">{account.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Phone
                </dt>
                <dd className="mt-1 text-slate-900">
                  {account.phone ?? 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Photo URL
                </dt>
                <dd className="mt-1 break-all text-slate-900">
                  {account.photoUrl ?? 'Not set'}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Provider Profile Summary
            </h2>
            {profile && (
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/onboarding#business-profile"
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                >
                  Edit provider profile
                </Link>
                <Link
                  to="/onboarding#offered-services"
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Edit offered services
                </Link>
              </div>
            )}
          </div>

          {profileLoading && (
            <p className="mt-3 text-sm text-slate-600">
              Loading provider profile...
            </p>
          )}

          {profileError && (
            <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3">
              <p className="text-xs text-red-700">
                Unable to load provider profile.
              </p>
              <button
                type="button"
                onClick={() => {
                  void refetchProfile();
                }}
                className="mt-2 rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white"
              >
                Retry
              </button>
            </div>
          )}

          {!profileLoading && !profileError && !profile && (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-4">
              <p className="text-sm text-slate-600">
                You have not completed your provider onboarding profile yet.
              </p>
              <Link
                to="/onboarding"
                className="mt-3 inline-block rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
              >
                Start onboarding
              </Link>
            </div>
          )}

          {profile && (
            <div className="mt-4 space-y-5">
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Display Name
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {profile.displayName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    City
                  </dt>
                  <dd className="mt-1 text-slate-900">{profile.city}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Experience
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {profile.experienceYears} years
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Rating
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {Number(profile.ratingAvg).toFixed(1)} (
                    {profile.ratingCount} reviews)
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Verification Status
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {profile.verificationStatus}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Online Status
                  </dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {profile.online ? 'Online' : 'Offline'}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Bio
                  </dt>
                  <dd className="mt-1 text-slate-800">
                    {profile.bio ?? 'Not provided'}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Offered Services ({profile.services.length})
                </h3>
                {profile.services.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">
                    No offered services configured yet.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200 text-sm">
                    {profile.services.map((svc) => (
                      <li
                        key={svc.serviceId}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                      >
                        <span className="font-medium text-slate-900">
                          {svc.serviceName}
                          {svc.categoryName ? ` (${svc.categoryName})` : ''}
                        </span>
                        <span className="text-xs text-slate-600">
                          {svc.customPrice != null
                            ? `INR ${Number(svc.customPrice).toFixed(2)}`
                            : 'Base pricing'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>

        <ChangePasswordSection />
      </div>
    </ProviderLayout>
  );
}
