import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import { fetchPublicService, formatServicePrice } from '../lib/catalogApi';

export function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();

  const {
    data: service,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['public-service', id],
    queryFn: () => fetchPublicService(id ?? ''),
    enabled: Boolean(id),
    retry: false,
  });

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-2xl space-y-4">
        <Link
          to="/services"
          className="inline-block text-xs font-medium text-slate-700 underline hover:text-slate-900"
        >
          Back to services
        </Link>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading service details...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <h1 className="text-lg font-semibold text-red-900">
              Service unavailable
            </h1>
            <p className="mt-1 text-sm text-red-700">
              This service could not be found or is currently inactive.
            </p>
          </div>
        )}

        {service && (
          <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {service.categoryName}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              {service.name}
            </h1>
            {service.description && (
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                {service.description}
              </p>
            )}

            <dl className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Pricing
                </dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {formatServicePrice(service)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Pricing model
                </dt>
                <dd className="mt-1 text-sm text-slate-800">
                  {service.pricingType}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase text-slate-500">
                  Estimated duration
                </dt>
                <dd className="mt-1 text-sm text-slate-800">
                  {service.durationMinutes
                    ? `${service.durationMinutes} minutes`
                    : 'Depends on scope'}
                </dd>
              </div>
            </dl>
          </article>
        )}
      </div>
    </CustomerLayout>
  );
}
