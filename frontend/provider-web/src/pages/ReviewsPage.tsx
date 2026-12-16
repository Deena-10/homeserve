import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ProviderLayout } from '../components/ProviderLayout';
import { fetchMyReviews } from '../lib/bookingApi';
import { fetchMyProviderProfile } from '../lib/providerApi';

export function ReviewsPage() {
  const [page, setPage] = useState(0);

  const { data: profile } = useQuery({
    queryKey: ['my-provider-profile'],
    queryFn: fetchMyProviderProfile,
    retry: false,
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['provider-my-reviews', page],
    queryFn: () => fetchMyReviews(page, 20),
  });

  return (
    <ProviderLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">My Reviews</h1>
            <p className="mt-1 text-sm text-slate-600">
              Customer ratings and feedback from completed jobs.
            </p>
          </div>
          {profile && (
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-sm">
              Average Rating:{' '}
              {profile.ratingCount > 0
                ? `${Number(profile.ratingAvg).toFixed(1)} (${profile.ratingCount} reviews)`
                : 'No ratings yet'}
            </div>
          )}
        </div>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading reviews...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p>Unable to load reviews.</p>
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
            No customer reviews yet.
          </div>
        )}

        {data && data.content.length > 0 && (
          <div className="space-y-3">
            {data.content.map((rev) => (
              <article
                key={rev.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      {rev.serviceName}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Customer: {rev.customerName}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                    {rev.rating} / 5 stars
                  </span>
                </div>
                {rev.comment && (
                  <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  {new Date(rev.createdAt).toLocaleString()}
                </p>
              </article>
            ))}

            {data.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-xs">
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
