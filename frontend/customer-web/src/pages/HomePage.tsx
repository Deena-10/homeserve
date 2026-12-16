import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import { RecentServicesSection } from '../components/RecentServicesSection';
import { fetchGatewayHealth } from '../lib/api';
import {
  fetchPublicCategories,
  fetchPublicServices,
  formatServicePrice,
} from '../lib/catalogApi';
import { useAuthStore } from '../store/authStore';

export function HomePage() {
  const navigate = useNavigate();
  const { user, accessToken, refreshToken } = useAuthStore();
  const hasSession = Boolean(user && accessToken && refreshToken);
  const [searchQuery, setSearchQuery] = useState('');

  const {
    data: categories,
    isLoading: categoriesLoading,
    isError: categoriesError,
  } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const { data: featuredServices, isLoading: servicesLoading } = useQuery({
    queryKey: ['public-services-featured'],
    queryFn: () => fetchPublicServices({ page: 0, size: 6 }),
  });

  const {
    data: healthData,
    isLoading: healthLoading,
    isError: healthError,
    refetch: refetchHealth,
  } = useQuery({
    queryKey: ['gateway-health'],
    queryFn: fetchGatewayHealth,
    retry: false,
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/services?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/services');
    }
  };

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            HomeServe Platform
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Customer Portal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Browse home services, search by category or keyword, and explore
            transparent pricing.
          </p>

          <form
            onSubmit={handleSearch}
            className="mt-5 flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="search"
              aria-label="Search services"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for fan repair, plumbing, AC service..."
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Search services
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">
              Service Categories
            </h2>
            <Link
              to="/services"
              className="text-xs font-medium text-slate-700 underline hover:text-slate-900"
            >
              View all services
            </Link>
          </div>

          {categoriesLoading && (
            <p className="mt-4 text-sm text-slate-600">Loading categories...</p>
          )}

          {categoriesError && (
            <p className="mt-4 text-sm text-red-600">
              Unable to load categories right now.
            </p>
          )}

          {categories && categories.length === 0 && (
            <p className="mt-4 text-sm text-slate-600">
              No active categories available.
            </p>
          )}

          {categories && categories.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/services?categoryId=${category.id}`}
                  className="rounded-lg border border-slate-200 p-4 transition hover:border-slate-400 hover:bg-slate-50"
                >
                  <h3 className="text-sm font-semibold text-slate-900">
                    {category.name}
                  </h3>
                  {category.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {category.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        {!servicesLoading &&
          featuredServices &&
          featuredServices.content.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">
                Popular Services
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {featuredServices.content.map((service) => (
                  <Link
                    key={service.id}
                    to={`/services/${service.id}`}
                    className="rounded-lg border border-slate-200 p-4 transition hover:border-slate-400 hover:bg-slate-50"
                  >
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {service.categoryName}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900">
                      {service.name}
                    </h3>
                    <p className="mt-2 text-xs font-medium text-slate-800">
                      {formatServicePrice(service)}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

        {hasSession && user && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-800">
              Signed-in Account
            </h2>
            <p className="mt-2 text-sm text-slate-700">
              {user.name} ({user.email}) - {user.role}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                to="/profile"
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Manage profile
              </Link>
              <Link
                to="/addresses"
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Manage addresses
              </Link>
            </div>
          </section>
        )}

        <RecentServicesSection />

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              Gateway Health
            </h2>
            <button
              type="button"
              onClick={() => {
                void refetchHealth();
              }}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              Refresh
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-700">
            {healthLoading && 'Checking gateway status...'}
            {healthError && 'Gateway unavailable'}
            {healthData && `Status: ${healthData.status}`}
          </p>
        </section>
      </div>
    </CustomerLayout>
  );
}
