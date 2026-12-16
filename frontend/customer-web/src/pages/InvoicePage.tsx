import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { CustomerLayout } from '../components/CustomerLayout';
import { fetchBookingInvoice } from '../lib/bookingApi';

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
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            to={id ? `/bookings/${id}` : '/bookings'}
            className="text-xs font-medium text-slate-700 underline hover:text-slate-900"
          >
            Back to booking
          </Link>
          {invoice && (
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
            >
              Print / Save as PDF
            </button>
          )}
        </div>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading invoice...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <h1 className="text-lg font-semibold text-red-900">
              Invoice unavailable
            </h1>
            <p className="mt-1 text-sm text-red-700">
              Invoices are only available for completed bookings to booking
              participants.
            </p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-3 rounded border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {invoice && (
          <article className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:border-0 print:p-0 print:shadow-none">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  HomeServe Invoice
                </p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900">
                  {invoice.invoiceNumber}
                </h1>
              </div>
              <div className="text-right text-xs text-slate-600">
                <p>Issued: {new Date(invoice.issuedAt).toLocaleString()}</p>
                <p>Booking ID: {invoice.bookingId}</p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">
                  Billed To
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {invoice.customerName}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">
                  Service Provider
                </p>
                <p className="mt-1 font-semibold text-slate-900">
                  {invoice.providerName}
                </p>
              </div>
            </div>

            <table className="mt-6 w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2 font-semibold">Service</th>
                  <th className="py-2 font-semibold">Pricing</th>
                  <th className="py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.lineItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-3 font-medium text-slate-900">
                      {item.serviceName}
                    </td>
                    <td className="py-3 text-slate-600">{item.priceType}</td>
                    <td className="py-3 text-right font-medium text-slate-900">
                      INR {Number(item.amount).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Subtotal</dt>
                <dd className="font-medium text-slate-900">
                  INR {Number(invoice.subtotal).toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">
                  Tax ({Number(invoice.taxPercent).toFixed(2)}%)
                </dt>
                <dd className="font-medium text-slate-900">
                  INR {Number(invoice.taxAmount).toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <dt>Total</dt>
                <dd>INR {Number(invoice.totalAmount).toFixed(2)}</dd>
              </div>
            </dl>

            <p className="mt-6 rounded-md bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">
              Payment Note: {invoice.paymentNote}
            </p>
          </article>
        )}
      </div>
    </CustomerLayout>
  );
}
