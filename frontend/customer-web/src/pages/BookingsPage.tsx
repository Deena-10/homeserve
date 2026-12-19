import { useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  FileText,
  MapPin,
  Plus,
  UserCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import { Badge } from '../components/ui/badge';
import { Breadcrumb } from '../components/ui/breadcrumb';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { EmptyState } from '../components/ui/empty-state';
import { ErrorState } from '../components/ui/error-state';
import { PageHeader } from '../components/ui/page-header';
import { Pagination } from '../components/ui/pagination';
import { Skeleton } from '../components/ui/skeleton';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../components/ui/tabs';
import { fetchMyBookings } from '../lib/bookingApi';
import {
  formatDateTimeIst,
  formatInr,
  getBookingStatusMeta,
} from '../lib/format';
import type { BookingStatus } from '../types/booking';

type TabKey = 'upcoming' | 'in_progress' | 'completed' | 'cancelled';

const TABS: Array<{
  key: TabKey;
  label: string;
  statuses: BookingStatus[];
}> = [
  { key: 'upcoming', label: 'Upcoming', statuses: ['REQUESTED', 'ACCEPTED'] },
  {
    key: 'in_progress',
    label: 'In progress',
    statuses: ['PROVIDER_ON_THE_WAY', 'IN_PROGRESS'],
  },
  { key: 'completed', label: 'Completed', statuses: ['COMPLETED'] },
  {
    key: 'cancelled',
    label: 'Cancelled',
    statuses: ['CANCELLED', 'EXPIRED'],
  },
];

export function BookingsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('upcoming');
  const [page, setPage] = useState(0);

  const activeIndex = Math.max(
    0,
    TABS.findIndex((t) => t.key === activeTab),
  );
  const currentTab = TABS[activeIndex] ?? TABS[0];

  const tabQueries = useQueries({
    queries: TABS.map((tab) => ({
      queryKey: ['my-bookings', tab.key, 0] as const,
      queryFn: () =>
        fetchMyBookings({ statuses: tab.statuses, page: 0, size: 10 }),
    })),
  });

  const pagedQuery = useQuery({
    queryKey: ['my-bookings', activeTab, page],
    queryFn: () =>
      fetchMyBookings({ statuses: currentTab.statuses, page, size: 10 }),
    enabled: page > 0,
  });

  const firstPageQuery = tabQueries[activeIndex];
  const activeQuery = page === 0 ? firstPageQuery : pagedQuery;
  const { data, isLoading, isError, refetch } = activeQuery;

  const handleTabChange = (next: string) => {
    setActiveTab(next as TabKey);
    setPage(0);
  };

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'My Bookings' }]}
        />

        <PageHeader
          title="My Bookings"
          description="Track active service requests, copy completion OTP codes, and download invoices."
          actions={
            <Button asChild size="sm">
              <Link to="/services">
                <Plus aria-hidden="true" className="h-4 w-4" />
                Book a service
              </Link>
            </Button>
          }
        />

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList
            aria-label="Booking status"
            className="w-full justify-start overflow-x-auto"
          >
            {TABS.map((tab, idx) => {
              const count = tabQueries[idx]?.data?.totalElements;
              return (
                <TabsTrigger key={tab.key} value={tab.key}>
                  <span>{tab.label}</span>
                  {typeof count === 'number' && (
                    <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-background px-1.5 text-[11px] font-semibold text-foreground">
                      {count}
                    </span>
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {TABS.map((tab) => (
            <TabsContent key={tab.key} value={tab.key}>
              {tab.key === activeTab && (
                <div className="space-y-4">
                  {isLoading && (
                    <div className="space-y-3" aria-label="Loading bookings">
                      <Skeleton className="h-32 w-full rounded-xl" />
                      <Skeleton className="h-32 w-full rounded-xl" />
                      <Skeleton className="h-32 w-full rounded-xl" />
                    </div>
                  )}

                  {isError && (
                    <ErrorState
                      title="Unable to load bookings right now"
                      message="Check your connection and try loading your bookings again."
                      onRetry={() => {
                        void refetch();
                      }}
                    />
                  )}

                  {!isLoading &&
                    !isError &&
                    data &&
                    data.content.length === 0 && (
                      <EmptyState
                        icon={
                          <Calendar aria-hidden="true" className="h-6 w-6" />
                        }
                        title={`No bookings in ${tab.label.toLowerCase()}`}
                        description="Browse HomeServe categories to schedule an electrician, plumber, AC specialist, or cleaner."
                        action={
                          <Button asChild size="sm">
                            <Link to="/services">Browse services</Link>
                          </Button>
                        }
                      />
                    )}

                  {!isLoading &&
                    !isError &&
                    data &&
                    data.content.length > 0 && (
                      <div className="space-y-3">
                        {data.content.map((booking) => {
                          const statusMeta = getBookingStatusMeta(
                            booking.status,
                          );
                          return (
                            <Card
                              key={booking.id}
                              className="transition-shadow duration-200 hover:shadow-md"
                            >
                              <CardContent className="p-5">
                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                                  <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge variant="outline">
                                        {booking.categoryName}
                                      </Badge>
                                      <Badge variant={statusMeta.variant}>
                                        {statusMeta.label}
                                      </Badge>
                                    </div>
                                    <h2 className="text-base font-semibold text-foreground">
                                      {booking.serviceName}
                                    </h2>
                                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                      <span className="inline-flex items-center gap-1">
                                        <Calendar
                                          aria-hidden="true"
                                          className="h-3.5 w-3.5 text-primary"
                                        />
                                        {formatDateTimeIst(
                                          booking.scheduledStart,
                                        )}
                                      </span>
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin
                                          aria-hidden="true"
                                          className="h-3.5 w-3.5 text-primary"
                                        />
                                        {booking.city}
                                      </span>
                                      {booking.providerName && (
                                        <span className="inline-flex items-center gap-1">
                                          <UserCheck
                                            aria-hidden="true"
                                            className="h-3.5 w-3.5 text-success"
                                          />
                                          {booking.providerName}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end">
                                    <p className="text-base font-bold text-foreground">
                                      {formatInr(
                                        booking.finalPrice ??
                                          booking.estimatedPrice,
                                      )}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2">
                                      {booking.status === 'COMPLETED' && (
                                        <Button
                                          asChild
                                          size="sm"
                                          variant="outline"
                                        >
                                          <Link
                                            to={`/bookings/${booking.id}/invoice`}
                                          >
                                            <FileText
                                              aria-hidden="true"
                                              className="h-3.5 w-3.5"
                                            />
                                            View invoice
                                          </Link>
                                        </Button>
                                      )}
                                      <Button asChild size="sm">
                                        <Link to={`/bookings/${booking.id}`}>
                                          View details
                                          <ArrowRight
                                            aria-hidden="true"
                                            className="h-3.5 w-3.5"
                                          />
                                        </Link>
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })}

                        <Pagination
                          page={data.page}
                          totalPages={data.totalPages}
                          totalItems={data.totalElements}
                          onPageChange={setPage}
                        />
                      </div>
                    )}
                </div>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </CustomerLayout>
  );
}
