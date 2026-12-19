import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert';
import { Breadcrumb } from '../components/ui/breadcrumb';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { ErrorState } from '../components/ui/error-state';
import { Skeleton } from '../components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table';
import { fetchBookingInvoice } from '../lib/bookingApi';
import {
  formatDateTimeIst,
  formatInr,
  formatPricingTypeLabel,
} from '../lib/format';

export function InvoicePage() {
  const { id } = useParams<{ id: string }>();

  const {
    data: invoice,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['booking-invoice', id],
    queryFn: () => fetchBookingInvoice(id ?? ''),
    enabled: Boolean(id),
    retry: false,
  });

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="no-print space-y-3">
          <Breadcrumb
            items={[
              { label: 'Home', to: '/' },
              { label: 'My Bookings', to: '/bookings' },
              { label: 'Invoice' },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link to={id ? `/bookings/${id}` : '/bookings'}>
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
                Back to booking
              </Link>
            </Button>
            {invoice && (
              <Button type="button" onClick={() => window.print()}>
                <Printer aria-hidden="true" className="h-4 w-4" />
                Print / Save as PDF
              </Button>
            )}
          </div>
        </div>

        {isLoading && (
          <div className="space-y-4" aria-label="Loading invoice">
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        )}

        {isError && (
          <ErrorState
            title="Invoice unavailable"
            message="Invoices are only available for completed bookings to booking participants."
            onRetry={() => {
              void refetch();
            }}
          />
        )}

        {invoice && (
          <Card className="overflow-hidden print:border-0 print:shadow-none">
            <CardContent className="space-y-6 p-6 sm:p-8 print:p-0">
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
                      HS
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      HomeServe Invoice
                    </span>
                  </div>
                  <h1 className="pt-1 text-2xl font-bold tracking-tight text-foreground">
                    {invoice.invoiceNumber}
                  </h1>
                </div>
                <div className="text-left text-xs text-muted-foreground sm:text-right">
                  <p className="font-medium text-foreground">Issued (IST)</p>
                  <p>{formatDateTimeIst(invoice.issuedAt)}</p>
                </div>
              </header>

              <div className="grid gap-6 rounded-xl border border-border bg-muted/40 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Billed To
                  </p>
                  <p className="mt-1 font-semibold text-foreground">
                    {invoice.customerName}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Service Provider
                  </p>
                  <p className="mt-1 font-semibold text-foreground">
                    {invoice.providerName}
                  </p>
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Pricing</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.lineItems.map((item, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-medium">
                        {item.serviceName}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatPricingTypeLabel(item.priceType)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatInr(item.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <dl className="ml-auto max-w-xs space-y-2 border-t border-border pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="font-medium text-foreground">
                    {formatInr(invoice.subtotal)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    Tax ({Number(invoice.taxPercent).toFixed(2)}%)
                  </dt>
                  <dd className="font-medium text-foreground">
                    {formatInr(invoice.taxAmount)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-border pt-2.5 text-base font-bold text-foreground">
                  <dt>Total</dt>
                  <dd>{formatInr(invoice.totalAmount)}</dd>
                </div>
              </dl>

              <Alert variant="info">
                <AlertTitle>Payment Note</AlertTitle>
                <AlertDescription>
                  Payment Note: {invoice.paymentNote}
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        )}
      </div>
    </CustomerLayout>
  );
}
