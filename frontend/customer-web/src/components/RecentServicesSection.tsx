import { useQuery } from '@tanstack/react-query';
import { Calendar, Receipt } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from './ui/card';
import { EmptyState } from './ui/empty-state';
import { ErrorState } from './ui/error-state';
import { Skeleton } from './ui/skeleton';
import { fetchMyBookings } from '../lib/bookingApi';
import { formatDateIst, formatInr } from '../lib/format';
import { useAuthStore } from '../store/authStore';

export function RecentServicesSection() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const user = useAuthStore((state) => state.user);
  const isCustomer = Boolean(
    accessToken && refreshToken && user?.role === 'CUSTOMER',
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['recent-completed-bookings'],
    queryFn: () =>
      fetchMyBookings({ statuses: ['COMPLETED'], page: 0, size: 3 }),
    enabled: isCustomer,
    retry: false,
  });

  if (!isCustomer) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>Recent Services</CardTitle>
          <CardDescription>Your last 3 completed visits.</CardDescription>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link to="/bookings">View all bookings</Link>
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}
        {isError && (
          <ErrorState
            title="Unable to load recent services"
            message="Please retry to fetch your completed bookings."
            onRetry={() => {
              void refetch();
            }}
          />
        )}
        {data && data.content.length === 0 && (
          <EmptyState
            title="No completed services yet"
            description="Once a booking is completed, your visit summary and invoice appear here."
            action={
              <Button variant="secondary" size="sm" asChild>
                <Link to="/services">Explore services</Link>
              </Button>
            }
          />
        )}
        {data && data.content.length > 0 && (
          <ul className="space-y-3">
            {data.content.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {item.serviceName}
                    </p>
                    <Badge variant="success">Completed</Badge>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>
                      {item.categoryName} - {formatDateIst(item.scheduledStart)}
                    </span>
                    <span>
                      ({formatInr(item.finalPrice ?? item.estimatedPrice)})
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/bookings/${item.id}/invoice`}>
                      <Receipt aria-hidden="true" className="h-3.5 w-3.5" />
                      Invoice
                    </Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/bookings/${item.id}`}>Details</Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
