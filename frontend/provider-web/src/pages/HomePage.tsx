import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ProviderLayout } from '../components/ProviderLayout';
import { fetchGatewayHealth } from '../lib/api';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  acceptBookingRequest,
  fetchOpenBookingRequests,
  fetchProviderBookings,
  rejectBookingRequest,
} from '../lib/bookingApi';
import { fetchMyProviderProfile } from '../lib/providerApi';
import { useAuthStore } from '../store/authStore';

export function HomePage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ['my-provider-profile'],
    queryFn: fetchMyProviderProfile,
    retry: false,
  });

  const isApproved = profile?.verificationStatus === 'APPROVED';
  const isOnline = Boolean(isApproved && profile?.online);

  const {
    data: openRequests,
    isLoading: requestsLoading,
    isError: requestsError,
  } = useQuery({
    queryKey: ['provider-open-requests'],
    queryFn: () => fetchOpenBookingRequests(0, 10),
    enabled: isOnline,
    retry: false,
  });

  const {
    data: upcomingJobs,
    isLoading: upcomingLoading,
    isError: upcomingError,
  } = useQuery({
    queryKey: ['provider-upcoming'],
    queryFn: () =>
      fetchProviderBookings({
        statuses: ['ACCEPTED', 'PROVIDER_ON_THE_WAY', 'IN_PROGRESS'],
        page: 0,
        size: 10,
      }),
    enabled: isApproved,
    retry: false,
  });

  const acceptMutation = useMutation({
    mutationFn: (id: string) => acceptBookingRequest(id),
    onSuccess: (accepted) => {
      setActionError(null);
      void queryClient.invalidateQueries({
        queryKey: ['provider-open-requests'],
      });
      void queryClient.invalidateQueries({ queryKey: ['provider-upcoming'] });
      navigate(`/jobs/${accepted.id}`);
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Unable to accept booking request.'),
      );
      void queryClient.invalidateQueries({
        queryKey: ['provider-open-requests'],
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => rejectBookingRequest(id),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({
        queryKey: ['provider-open-requests'],
      });
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Unable to reject booking request.'),
      );
    },
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['gateway-health'],
    queryFn: fetchGatewayHealth,
    retry: false,
  });

  return (
    <ProviderLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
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
        </div>

        {actionError && (
          <p
            role="alert"
            className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {actionError}
          </p>
        )}

        {isApproved && (
          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                New Requests
              </h2>
              {!isOnline && (
                <p className="mt-2 text-xs text-slate-600">
                  You are currently offline. Turn Online on in Onboarding to
                  view and accept incoming requests.
                </p>
              )}
              {isOnline && requestsLoading && (
                <p className="mt-2 text-xs text-slate-600">
                  Loading open requests...
                </p>
              )}
              {isOnline && requestsError && (
                <p className="mt-2 text-xs text-red-600">
                  Unable to load open requests right now.
                </p>
              )}
              {isOnline &&
                openRequests &&
                openRequests.content.length === 0 && (
                  <p className="mt-2 text-xs text-slate-600">
                    No matching requests right now.
                  </p>
                )}
              {isOnline && openRequests && openRequests.content.length > 0 && (
                <div className="mt-3 space-y-3">
                  {openRequests.content.map((req) => (
                    <article
                      key={req.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <p className="font-semibold text-slate-900">
                        {req.serviceName}
                      </p>
                      <p className="text-slate-700">
                        Customer: {req.customerFirstName} - Area: {req.area}
                      </p>
                      <p className="text-slate-600">
                        {new Date(req.scheduledStart).toLocaleString()} - INR{' '}
                        {Number(req.estimatedPrice).toFixed(2)}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={
                            acceptMutation.isPending || rejectMutation.isPending
                          }
                          onClick={() => acceptMutation.mutate(req.id)}
                          className="rounded bg-emerald-700 px-3 py-1 font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={
                            acceptMutation.isPending || rejectMutation.isPending
                          }
                          onClick={() => rejectMutation.mutate(req.id)}
                          className="rounded border border-slate-300 px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Upcoming Jobs
              </h2>
              {upcomingLoading && (
                <p className="mt-2 text-xs text-slate-600">Loading jobs...</p>
              )}
              {upcomingError && (
                <p className="mt-2 text-xs text-red-600">
                  Unable to load upcoming jobs.
                </p>
              )}
              {upcomingJobs && upcomingJobs.content.length === 0 && (
                <p className="mt-2 text-xs text-slate-600">
                  No upcoming active jobs yet.
                </p>
              )}
              {upcomingJobs && upcomingJobs.content.length > 0 && (
                <div className="mt-3 space-y-3">
                  {upcomingJobs.content.map((job) => (
                    <article
                      key={job.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {job.serviceName}
                          </p>
                          <p className="text-slate-700">
                            {job.customerName} - {job.city}
                          </p>
                          <p className="text-slate-600">
                            {new Date(job.scheduledStart).toLocaleString()}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                          {job.status}
                        </span>
                      </div>
                      <Link
                        to={`/jobs/${job.id}`}
                        className="mt-2 inline-block font-medium text-slate-900 underline"
                      >
                        Manage job
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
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
