import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { ProviderLayout } from '../components/ProviderLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  cancelJob,
  downloadJobImage,
  fetchJobDetail,
  updateJobStatus,
} from '../lib/bookingApi';

const completeSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit completion OTP from the customer'),
  finalPrice: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= 0),
      'Final price must be non-negative',
    ),
  note: z.string().trim().max(500, 'Note must be at most 500 characters'),
});

const cancelSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Enter at least 3 characters')
    .max(500, 'Reason must be at most 500 characters'),
});

type CompleteFormValues = z.infer<typeof completeSchema>;
type CancelFormValues = z.infer<typeof cancelSchema>;

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    data: job,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['provider-job-detail', id],
    queryFn: () => fetchJobDetail(id ?? ''),
    enabled: Boolean(id),
    retry: false,
  });

  const completeForm = useForm<CompleteFormValues>({
    resolver: zodResolver(completeSchema),
    defaultValues: { otp: '', finalPrice: '', note: '' },
  });

  const cancelForm = useForm<CancelFormValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: '' },
  });

  const statusMutation = useMutation({
    mutationFn: (payload: {
      status: 'PROVIDER_ON_THE_WAY' | 'IN_PROGRESS' | 'COMPLETED';
      otp?: string;
      note?: string;
      finalPrice?: number;
    }) => updateJobStatus(id ?? '', payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['provider-job-detail', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['provider-upcoming'] });
      void queryClient.invalidateQueries({ queryKey: ['provider-history'] });
      void queryClient.invalidateQueries({ queryKey: ['recent-customers'] });
      setErrorMessage(null);
      setStatusMessage(`Status updated to ${updated.status}.`);
      completeForm.reset();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(
        extractApiErrorMessage(err, 'Unable to update job status.'),
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => cancelJob(id ?? '', reason),
    onSuccess: (updated) => {
      queryClient.setQueryData(['provider-job-detail', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['provider-upcoming'] });
      void queryClient.invalidateQueries({ queryKey: ['provider-history'] });
      setErrorMessage(null);
      setStatusMessage('Job cancelled.');
      cancelForm.reset();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(extractApiErrorMessage(err, 'Unable to cancel job.'));
    },
  });

  const canCancel =
    job?.status === 'ACCEPTED' || job?.status === 'PROVIDER_ON_THE_WAY';

  return (
    <ProviderLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          to="/"
          className="inline-block text-xs font-medium text-slate-700 underline hover:text-slate-900"
        >
          Back to dashboard
        </Link>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading job details...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <h1 className="text-lg font-semibold text-red-900">
              Job unavailable
            </h1>
            <p className="mt-1 text-sm text-red-700">
              This job could not be loaded or is not assigned to you.
            </p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-3 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        )}

        {job && (
          <>
            {statusMessage && (
              <p
                role="status"
                className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
              >
                {statusMessage}
              </p>
            )}
            {errorMessage && (
              <p
                role="alert"
                className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {errorMessage}
              </p>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {job.categoryName}
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-slate-900">
                    {job.serviceName}
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">
                    Scheduled: {new Date(job.scheduledStart).toLocaleString()} -{' '}
                    {new Date(job.scheduledEnd).toLocaleTimeString()}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
                  {job.status}
                </span>
              </div>

              <dl className="mt-5 grid gap-4 border-t border-slate-200 pt-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Customer
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {job.customerName}
                    {job.customerPhone && (
                      <p className="text-xs text-slate-600">
                        Phone: {job.customerPhone}
                      </p>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Price ({job.priceType})
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    INR{' '}
                    {Number(job.finalPrice ?? job.estimatedPrice).toFixed(2)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Full service address
                  </dt>
                  <dd className="mt-1 text-slate-800">
                    {job.addressSnapshot.label} - {job.addressSnapshot.line1}
                    {job.addressSnapshot.line2
                      ? `, ${job.addressSnapshot.line2}`
                      : ''}
                    , {job.addressSnapshot.city}, {job.addressSnapshot.state}{' '}
                    {job.addressSnapshot.pincode}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-slate-200 pt-4">
                <h2 className="text-xs font-medium uppercase text-slate-500">
                  Problem description
                </h2>
                <p className="mt-1 text-sm text-slate-800">
                  {job.problemDescription}
                </p>
              </div>

              {job.status === 'COMPLETED' && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <Link
                    to={`/jobs/${job.id}/invoice`}
                    className="inline-block rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    View Invoice
                  </Link>
                </div>
              )}
            </section>

            {job.status === 'ACCEPTED' && (
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Next Step
                </h2>
                <button
                  type="button"
                  disabled={statusMutation.isPending}
                  onClick={() =>
                    statusMutation.mutate({ status: 'PROVIDER_ON_THE_WAY' })
                  }
                  className="mt-3 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {statusMutation.isPending ? 'Updating...' : 'Mark on the way'}
                </button>
              </section>
            )}

            {job.status === 'PROVIDER_ON_THE_WAY' && (
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Next Step
                </h2>
                <button
                  type="button"
                  disabled={statusMutation.isPending}
                  onClick={() =>
                    statusMutation.mutate({ status: 'IN_PROGRESS' })
                  }
                  className="mt-3 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {statusMutation.isPending ? 'Updating...' : 'Start work'}
                </button>
              </section>
            )}

            {job.status === 'IN_PROGRESS' && (
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Complete Job with Customer OTP
                </h2>
                <form
                  onSubmit={completeForm.handleSubmit((values) => {
                    statusMutation.mutate({
                      status: 'COMPLETED',
                      otp: values.otp.trim(),
                      finalPrice:
                        values.finalPrice !== ''
                          ? Number(values.finalPrice)
                          : undefined,
                      note: values.note || undefined,
                    });
                  })}
                  className="mt-4 space-y-3"
                >
                  <div>
                    <label
                      htmlFor="completion-otp"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Customer 6-digit OTP
                    </label>
                    <input
                      id="completion-otp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      {...completeForm.register('otp')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    {completeForm.formState.errors.otp && (
                      <p className="mt-1 text-xs text-red-600">
                        {completeForm.formState.errors.otp.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="final-price"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Final price (INR, optional - defaults to{' '}
                      {Number(job.estimatedPrice).toFixed(2)})
                    </label>
                    <input
                      id="final-price"
                      type="number"
                      step="0.01"
                      placeholder={Number(job.estimatedPrice).toFixed(2)}
                      {...completeForm.register('finalPrice')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    {completeForm.formState.errors.finalPrice && (
                      <p className="mt-1 text-xs text-red-600">
                        {completeForm.formState.errors.finalPrice.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="completion-note"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Completion note (optional)
                    </label>
                    <input
                      id="completion-note"
                      type="text"
                      placeholder="Work checked with customer"
                      {...completeForm.register('note')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={statusMutation.isPending}
                    className="rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {statusMutation.isPending
                      ? 'Completing...'
                      : 'Complete job'}
                  </button>
                </form>
              </section>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Problem Photos ({job.images.length})
              </h2>
              {job.images.length === 0 ? (
                <p className="mt-2 text-xs text-slate-600">
                  No problem photos attached.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {job.images.map((img) => (
                    <li
                      key={img.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span>{img.originalName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void downloadJobImage(
                            job.id,
                            img.id,
                            img.originalName,
                          );
                        }}
                        className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Download
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Status Timeline
              </h2>
              <ol className="mt-3 space-y-2 border-l-2 border-slate-200 pl-4 text-xs">
                {job.history.map((entry) => (
                  <li key={entry.id}>
                    <p className="font-semibold text-slate-900">
                      {entry.fromStatus
                        ? `${entry.fromStatus} -> ${entry.toStatus}`
                        : entry.toStatus}
                    </p>
                    {entry.note && (
                      <p className="text-slate-700">{entry.note}</p>
                    )}
                    <p className="text-slate-500">
                      {new Date(entry.changedAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ol>
            </section>

            {canCancel && (
              <section className="rounded-xl border border-red-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Cancel Job
                </h2>
                <form
                  onSubmit={cancelForm.handleSubmit((values) =>
                    cancelMutation.mutate(values.reason),
                  )}
                  className="mt-3 space-y-3"
                >
                  <div>
                    <label
                      htmlFor="provider-cancel-reason"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Cancellation reason
                    </label>
                    <input
                      id="provider-cancel-reason"
                      type="text"
                      placeholder="Unable to reach location"
                      {...cancelForm.register('reason')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    {cancelForm.formState.errors.reason && (
                      <p className="mt-1 text-xs text-red-600">
                        {cancelForm.formState.errors.reason.message}
                      </p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={cancelMutation.isPending}
                    className="rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {cancelMutation.isPending ? 'Cancelling...' : 'Cancel job'}
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </div>
    </ProviderLayout>
  );
}
