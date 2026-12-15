import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import { fetchPublicService, formatServicePrice } from '../lib/catalogApi';
import { fetchApprovedProviders } from '../lib/providerApi';

export function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [cityFilter, setCityFilter] = useState('');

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

  const {
    data: providersPage,
    isLoading: providersLoading,
    isError: providersError,
  } = useQuery({
    queryKey: ['public-service-providers', id, cityFilter],
    queryFn: () => fetchApprovedProviders(id ?? '', cityFilter),
    enabled: Boolean(id && service),
    retry: false,
  });

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-2xl space-y-6">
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
          <>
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

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Verified Providers
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Approved professionals offering this service.
                  </p>
                </div>
                <input
                  type="search"
                  aria-label="Filter providers by city"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  placeholder="Filter by city..."
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                />
              </div>

              {providersLoading && (
                <p className="mt-4 text-sm text-slate-600">
                  Loading providers...
                </p>
              )}

              {providersError && (
                <p className="mt-4 text-sm text-red-600">
                  Unable to load providers right now.
                </p>
              )}

              {providersPage && providersPage.content.length === 0 && (
                <p className="mt-4 text-sm text-slate-600">
                  No verified providers available for this service yet.
                </p>
              )}

              {providersPage && providersPage.content.length > 0 && (
                <div className="mt-4 space-y-3">
                  {providersPage.content.map((provider) => {
                    const matchedService = provider.services.find(
                      (s) => s.serviceId === service.id,
                    );
                    return (
                      <article
                        key={provider.id}
                        className="rounded-lg border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {provider.displayName}
                            </h3>
                            <p className="text-xs text-slate-600">
                              {provider.city} - {provider.experienceYears} yrs
                              experience - Radius {provider.serviceRadiusKm} km
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                provider.online
                                  ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800'
                                  : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700'
                              }
                            >
                              {provider.online ? 'Online' : 'Offline'}
                            </span>
                            <span className="text-xs font-medium text-slate-800">
                              Rating:{' '}
                              {provider.ratingCount > 0
                                ? `${Number(provider.ratingAvg).toFixed(1)} (${provider.ratingCount})`
                                : 'New'}
                            </span>
                          </div>
                        </div>
                        {provider.bio && (
                          <p className="mt-2 text-xs text-slate-700">
                            {provider.bio}
                          </p>
                        )}
                        {provider.services.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {provider.services.map((svc) => (
                              <span
                                key={svc.serviceId}
                                className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                              >
                                {svc.serviceName}
                                {svc.categoryName
                                  ? ` (${svc.categoryName})`
                                  : ''}
                              </span>
                            ))}
                          </div>
                        )}
                        {matchedService?.customPrice != null && (
                          <p className="mt-2 text-xs font-medium text-slate-900">
                            {matchedService.serviceName} rate: INR{' '}
                            {Number(matchedService.customPrice).toFixed(2)}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
