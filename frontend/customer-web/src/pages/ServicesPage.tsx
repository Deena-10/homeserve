import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import {
  fetchPublicCategories,
  fetchPublicServices,
  formatServicePrice,
} from '../lib/catalogApi';

export function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryId = searchParams.get('categoryId') ?? '';
  const queryText = searchParams.get('q') ?? '';
  const page = Number(searchParams.get('page') ?? '0') || 0;
  const [searchInput, setSearchInput] = useState(queryText);

  const { data: categories } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const {
    data: servicesPage,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public-services', categoryId, queryText, page],
    queryFn: () =>
      fetchPublicServices({
        categoryId: categoryId || undefined,
        q: queryText || undefined,
        page,
        size: 12,
      }),
  });

  const updateFilters = (
    nextCategoryId: string,
    nextQ: string,
    nextPage: number,
  ) => {
    const nextParams = new URLSearchParams();
    if (nextCategoryId) {
      nextParams.set('categoryId', nextCategoryId);
    }
    if (nextQ.trim()) {
      nextParams.set('q', nextQ.trim());
    }
    if (nextPage > 0) {
      nextParams.set('page', String(nextPage));
    }
    setSearchParams(nextParams);
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    updateFilters(categoryId, searchInput, 0);
  };

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Services</h1>
          <p className="mt-1 text-sm text-slate-600">
            Filter by category or search for the home service you need.
          </p>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <form
            onSubmit={handleSearch}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <select
              aria-label="Filter by category"
              value={categoryId}
              onChange={(e) => updateFilters(e.target.value, queryText, 0)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              <option value="">All categories</option>
              {categories?.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <input
              type="search"
              aria-label="Search services"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search services..."
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />

            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Search
            </button>
          </form>
        </section>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading services...</p>
        )}

        {isError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">Unable to load services.</p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-2 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              Retry
            </button>
          </div>
        )}

        {servicesPage && servicesPage.content.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">
              No matching services found.
            </p>
          </div>
        )}

        {servicesPage && servicesPage.content.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {servicesPage.content.map((service) => (
                <article
                  key={service.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {service.categoryName}
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-slate-900">
                      {service.name}
                    </h2>
                    {service.description && (
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                        {service.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatServicePrice(service)}
                    </span>
                    <Link
                      to={`/services/${service.id}`}
                      className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      View details
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            {servicesPage.totalPages > 1 && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={page <= 0}
                  onClick={() => updateFilters(categoryId, queryText, page - 1)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-xs text-slate-600">
                  Page {page + 1} of {servicesPage.totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= servicesPage.totalPages}
                  onClick={() => updateFilters(categoryId, queryText, page + 1)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
