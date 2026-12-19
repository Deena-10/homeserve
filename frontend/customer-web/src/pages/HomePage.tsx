import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  Lock,
  Receipt,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CategoryIcon } from '../components/CategoryIcon';
import { CustomerLayout } from '../components/CustomerLayout';
import { RecentServicesSection } from '../components/RecentServicesSection';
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
import { Skeleton } from '../components/ui/skeleton';
import { fetchPublicCategories, fetchPublicServices } from '../lib/catalogApi';
import { formatPricingTypeLabel, formatServicePriceLabel } from '../lib/format';

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose a service',
    description:
      'Pick a category, check transparent INR rates, and select a convenient date and time.',
    icon: Search,
  },
  {
    step: '02',
    title: 'Track and share OTP',
    description:
      'Follow real-time progress and share your 6-digit completion code only after work is done.',
    icon: CalendarCheck,
  },
  {
    step: '03',
    title: 'Pay and review',
    description:
      'Pay on service, download your itemized invoice, and rate the specialist for others.',
    icon: Receipt,
  },
];

const TRUST_GUARANTEES = [
  {
    title: 'Verified Professionals',
    description:
      'Every provider submits identity proof and service qualifications reviewed by platform admins before going live.',
    icon: ShieldCheck,
  },
  {
    title: 'OTP-Confirmed Completion',
    description:
      'Jobs close only when you share your private 6-digit completion code at the end of the visit.',
    icon: Lock,
  },
  {
    title: 'Transparent INR Invoices',
    description:
      'Pricing snapshots lock at booking time so what you approve upfront matches your final invoice.',
    icon: Receipt,
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const {
    data: categories,
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ['public-categories'],
    queryFn: fetchPublicCategories,
  });

  const {
    data: popularServices,
    isLoading: servicesLoading,
    isError: servicesError,
    refetch: refetchServices,
  } = useQuery({
    queryKey: ['public-services-popular'],
    queryFn: () => fetchPublicServices({ page: 0, size: 6 }),
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(
      trimmed ? `/services?q=${encodeURIComponent(trimmed)}` : '/services',
    );
  };

  return (
    <CustomerLayout>
      <div className="space-y-12">
        <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary-subtle via-surface to-accent-subtle p-6 shadow-sm sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-accent/10 blur-3xl"
          />

          <div className="relative z-10 max-w-2xl space-y-5">
            <Badge variant="primary">Vetted Home Specialists</Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Home services, booked with confidence
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              Find trusted electricians, plumbers, painters, and AC technicians
              with upfront INR pricing and OTP-confirmed completion.
            </p>

            <form
              onSubmit={handleSearch}
              className="flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  aria-label="Search services"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search for fan repair, plumbing, deep cleaning..."
                  className="h-11 pl-10"
                />
              </div>
              <Button type="submit" size="lg">
                Search services
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Button>
            </form>

            {categories && categories.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Popular:
                </span>
                {categories.slice(0, 4).map((category) => (
                  <Link
                    key={category.id}
                    to={`/services?categoryId=${category.id}`}
                    className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary-subtle hover:text-primary-subtle-foreground"
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="categories-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="categories-heading"
                className="text-xl font-bold tracking-tight text-foreground"
              >
                Browse by Category
              </h2>
              <p className="text-sm text-muted-foreground">
                Select a trade to explore available services and verified pros.
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/services">
                View all services
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          {categoriesLoading && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-28 w-full rounded-xl" />
              ))}
            </div>
          )}

          {categoriesError && (
            <ErrorState
              title="Unable to load categories"
              message="Please try again to load service categories."
              onRetry={() => {
                void refetchCategories();
              }}
            />
          )}

          {categories && categories.length === 0 && (
            <EmptyState
              title="No active categories"
              description="Categories will appear here once configured by the platform."
            />
          )}

          {categories && categories.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/services?categoryId=${category.id}`}
                  className="group rounded-xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-subtle text-primary-subtle-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <CategoryIcon
                      slug={category.slug}
                      name={category.name}
                      className="h-5 w-5"
                    />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-foreground">
                    {category.name}
                  </h3>
                  {category.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {category.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        <section
          aria-labelledby="how-it-works-heading"
          className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-8"
        >
          <div className="space-y-1">
            <h2
              id="how-it-works-heading"
              className="text-xl font-bold tracking-tight text-foreground"
            >
              How HomeServe Works
            </h2>
            <p className="text-sm text-muted-foreground">
              Three simple steps from request to verified completion.
            </p>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-xl border border-border bg-background p-5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-subtle text-primary-subtle-foreground">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-bold tracking-widest text-muted-foreground">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="popular-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="popular-heading"
                className="text-xl font-bold tracking-tight text-foreground"
              >
                Popular Services
              </h2>
              <p className="text-sm text-muted-foreground">
                Ready-to-book services with clear pricing and estimated times.
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/services">
                Browse full catalog
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          {servicesLoading && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-48 w-full rounded-xl" />
              ))}
            </div>
          )}

          {servicesError && (
            <ErrorState
              title="Unable to load popular services"
              message="Please try again to load the service catalog."
              onRetry={() => {
                void refetchServices();
              }}
            />
          )}

          {popularServices && popularServices.content.length === 0 && (
            <EmptyState
              title="No active services available"
              description="Check back soon as new services are added."
            />
          )}

          {popularServices && popularServices.content.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {popularServices.content.map((service) => (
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
          )}
        </section>

        <section
          aria-labelledby="trust-heading"
          className="rounded-2xl border border-border bg-gradient-to-r from-neutral-900 to-neutral-800 p-6 text-white shadow-sm sm:p-8"
        >
          <h2 id="trust-heading" className="text-xl font-bold tracking-tight">
            Built for Peace of Mind
          </h2>
          <p className="mt-1 text-sm text-white/80">
            Clear standards from initial request through final review.
          </p>

          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {TRUST_GUARANTEES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-white/15 bg-white/5 p-5"
                >
                  <Icon aria-hidden="true" className="h-6 w-6 text-teal-300" />
                  <h3 className="mt-3 text-base font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/80">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <RecentServicesSection />
      </div>
    </CustomerLayout>
  );
}
