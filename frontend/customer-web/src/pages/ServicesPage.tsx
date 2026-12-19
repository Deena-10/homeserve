import { useMemo, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { CategoryIcon } from '../components/CategoryIcon';
import { CustomerLayout } from '../components/CustomerLayout';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { EmptyState } from '../components/ui/empty-state';
import { ErrorState } from '../components/ui/error-state';
import { Input } from '../components/ui/input';
import { PageHeader } from '../components/ui/page-header';
import { Pagination } from '../components/ui/pagination';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Skeleton } from '../components/ui/skeleton';
import { fetchPublicCategories, fetchPublicServices } from '../lib/catalogApi';
import { formatPricingTypeLabel, formatServicePriceLabel } from '../lib/format';
import { cn } from '../components/ui/cn';

type SortOption = 'recommended' | 'price-asc' | 'price-desc' | 'name';

export function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategoryId = searchParams.get('categoryId') ?? '';
  const activeQuery = searchParams.get('q') ?? '';
  const page = Math.max(0, Number(searchParams.get('page') ?? '0') || 0);

  const [queryInput, setQueryInput] = useState(activeQuery);
  const [sortBy, setSortBy] = useState<SortOption>('recommended');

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
    queryKey: ['public-services', activeCategoryId, activeQuery, page],
    queryFn: () =>
      fetchPublicServices({
        categoryId: activeCategoryId || undefined,
        q: activeQuery || undefined,
        page,
        size: 12,
      }),
  });

  const sortedServices = useMemo(() => {
    const items = [...(servicesPage?.content ?? [])];
    if (sortBy === 'price-asc') {
      return items.sort((a, b) => Number(a.basePrice) - Number(b.basePrice));
    }
    if (sortBy === 'price-desc') {
      return items.sort((a, b) => Number(b.basePrice) - Number(a.basePrice));
    }
    if (sortBy === 'name') {
      return items.sort((a, b) => a.name.localeCompare(b.name));
    }
    return items;
  }, [servicesPage?.content, sortBy]);

  const updateParams = (next: {
    categoryId?: string;
    q?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    if (next.categoryId) {
      params.set('categoryId', next.categoryId);
    }
    if (next.q) {
      params.set('q', next.q);
    }
    if (next.page && next.page > 0) {
      params.set('page', String(next.page));
    }
    setSearchParams(params);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateParams({
      categoryId: activeCategoryId || undefined,
      q: queryInput.trim() || undefined,
      page: 0,
    });
  };

  const clearFilters = () => {
    setQueryInput('');
    setSortBy('recommended');
    updateParams({});
  };

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <PageHeader
          title="Home Services"
          description="Compare upfront INR rates, estimated durations, and verified local specialists."
          breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Services' }]}
        />

        <section
          aria-label="Filter services"
          className="space-y-4 rounded-xl border border-border bg-surface p-5 shadow-xs"
        >
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                aria-label="Search services"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search by service name or task..."
                className="pl-9"
              />
            </div>

            <div className="w-full sm:w-52">
              <Select
                value={sortBy}
                onValueChange={(value) => setSortBy(value as SortOption)}
              >
                <SelectTrigger aria-label="Sort services">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recommended">Recommended</SelectItem>
                  <SelectItem value="price-asc">Price: Low to High</SelectItem>
                  <SelectItem value="price-desc">Price: High to Low</SelectItem>
                  <SelectItem value="name">Name: A to Z</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button type="submit">Search</Button>
          </form>

          {categories && categories.length > 0 && (
            <div
              role="group"
              aria-label="Filter by category"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                onClick={() =>
                  updateParams({
                    q: activeQuery || undefined,
                    page: 0,
                  })
                }
                aria-pressed={activeCategoryId === ''}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-200',
                  activeCategoryId === ''
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                All categories
              </button>
              {categories.map((cat) => {
                const selected = activeCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      updateParams({
                        categoryId: selected ? undefined : cat.id,
                        q: activeQuery || undefined,
                        page: 0,
                      })
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-200',
                      selected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <CategoryIcon
                      slug={cat.slug}
                      name={cat.name}
                      className="h-3.5 w-3.5"
                    />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-48 w-full rounded-xl" />
            ))}
          </div>
        )}

        {isError && (
          <ErrorState
            title="Unable to load services"
            message="We could not reach the service catalog right now."
            onRetry={() => {
              void refetch();
            }}
          />
        )}

        {servicesPage && sortedServices.length === 0 && (
          <EmptyState
            title="No matching services found"
            description="Try a different keyword or clear the selected category filter."
            action={
              (activeCategoryId || activeQuery) && (
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              )
            }
          />
        )}

        {servicesPage && sortedServices.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sortedServices.map((service) => (
                <Card
                  key={service.id}
                  className="flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary">{service.categoryName}</Badge>
                      <Badge variant="outline">
                        {formatPricingTypeLabel(service.pricingType)}
                      </Badge>
                    </div>
                    <CardTitle className="text-base">{service.name}</CardTitle>
                    {service.description && (
                      <CardDescription className="line-clamp-2">
                        {service.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardFooter className="flex items-center justify-between border-t border-border pt-4">
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {formatServicePriceLabel(service)}
                      </p>
                      {service.durationMinutes && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock aria-hidden="true" className="h-3 w-3" />
                          <span>{service.durationMinutes} mins</span>
                        </p>
                      )}
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/services/${service.id}`}>View details</Link>
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>

            <Pagination
              page={servicesPage.page}
              totalPages={servicesPage.totalPages}
              totalItems={servicesPage.totalElements}
              onPageChange={(nextPage) =>
                updateParams({
                  categoryId: activeCategoryId || undefined,
                  q: activeQuery || undefined,
                  page: nextPage,
                })
              }
            />
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
