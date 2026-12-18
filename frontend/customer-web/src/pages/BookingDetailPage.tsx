import { useState, type FormEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { CustomerLayout } from '../components/CustomerLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  cancelBooking,
  deleteBookingImage,
  downloadBookingImage,
  fetchBookingDetail,
  fetchBookingReview,
  submitBookingReview,
  uploadBookingImage,
} from '../lib/bookingApi';

const cancelSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Please enter at least 3 characters')
    .max(500, 'Reason must be at most 500 characters'),
});

const reviewSchema = z.object({
  rating: z
    .number()
    .int()
    .min(1, 'Rating must be between 1 and 5')
    .max(5, 'Rating must be between 1 and 5'),
  comment: z
    .string()
    .trim()
    .max(1000, 'Comment must be at most 1000 characters'),
});

type CancelFormValues = z.infer<typeof cancelSchema>;
type ReviewFormValues = z.infer<typeof reviewSchema>;

export function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);

  const {
    data: booking,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['booking-detail', id],
    queryFn: () => fetchBookingDetail(id ?? ''),
    enabled: Boolean(id),
    retry: false,
  });

  const isCompleted = booking?.status === 'COMPLETED';

  const { data: review, isLoading: reviewLoading } = useQuery({
    queryKey: ['booking-review', id],
    queryFn: () => fetchBookingReview(id ?? ''),
    enabled: Boolean(id && isCompleted),
    retry: false,
  });

  const reviewForm = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 5, comment: '' },
  });

  const reviewMutation = useMutation({
    mutationFn: (values: ReviewFormValues) =>
      submitBookingReview(id ?? '', {
        rating: values.rating,
        comment: values.comment || undefined,
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData(['booking-review', id], saved);
      void queryClient.invalidateQueries({
        queryKey: ['public-service-providers'],
      });
      setActionError(null);
      setActionMessage('Thank you for your review.');
      reviewForm.reset({ rating: 5, comment: '' });
    },
    onError: (err) => {
      setActionMessage(null);
      setActionError(
        extractApiErrorMessage(err, 'Unable to submit review right now.'),
      );
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CancelFormValues>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: '' },
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => cancelBooking(id ?? '', reason),
    onSuccess: (updated) => {
      queryClient.setQueryData(['booking-detail', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      void queryClient.invalidateQueries({
        queryKey: ['recent-completed-bookings'],
      });
      setActionError(null);
      setActionMessage('Booking cancelled.');
      reset();
    },
    onError: (err) => {
      setActionMessage(null);
      setActionError(
        extractApiErrorMessage(err, 'Unable to update booking right now.'),
      );
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadBookingImage(id ?? '', file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['booking-detail', id] });
      setSelectedPhoto(null);
      setActionError(null);
      setActionMessage('Photo uploaded.');
    },
    onError: (err) => {
      setActionMessage(null);
      setActionError(
        extractApiErrorMessage(err, 'Unable to update booking right now.'),
      );
    },
  });

  const deleteImageMutation = useMutation({
    mutationFn: (imageId: string) => deleteBookingImage(id ?? '', imageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['booking-detail', id] });
      setActionError(null);
      setActionMessage('Photo deleted.');
    },
    onError: (err) => {
      setActionMessage(null);
      setActionError(
        extractApiErrorMessage(err, 'Unable to delete photo right now.'),
      );
    },
  });

  const handlePhotoSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPhoto) {
      setActionError('Choose an image or PDF file to upload.');
      return;
    }
    setActionError(null);
    setActionMessage(null);
    uploadMutation.mutate(selectedPhoto);
  };

  const canCancel =
    booking?.status === 'REQUESTED' ||
    booking?.status === 'ACCEPTED' ||
    booking?.status === 'PROVIDER_ON_THE_WAY';

  const canDeletePhotos =
    booking?.status === 'REQUESTED' || booking?.status === 'ACCEPTED';

  const canUploadMorePhotos =
    booking != null &&
    booking.status !== 'COMPLETED' &&
    booking.status !== 'CANCELLED' &&
    booking.status !== 'EXPIRED' &&
    booking.images.length < 5;

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          to="/bookings"
          className="inline-block text-xs font-medium text-slate-700 underline hover:text-slate-900"
        >
          Back to my bookings
        </Link>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading booking details...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <h1 className="text-lg font-semibold text-red-900">
              Booking unavailable
            </h1>
            <p className="mt-1 text-sm text-red-700">
              This booking could not be loaded.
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

        {booking && (
          <>
            {actionMessage && (
              <p
                role="status"
                className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
              >
                {actionMessage}
              </p>
            )}
            {actionError && (
              <p
                role="alert"
                className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {actionError}
              </p>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {booking.categoryName}
                  </p>
                  <h1 className="mt-1 text-2xl font-bold text-slate-900">
                    {booking.serviceName}
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">
                    Booking ID: {booking.id}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
                  {booking.status}
                </span>
              </div>

              {booking.completionOtp && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
                    Completion OTP
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-widest text-amber-950">
                    {booking.completionOtp}
                  </p>
                  <p className="mt-1 text-xs text-amber-800">
                    Share this 6-digit code with your provider only after the
                    work is finished.
                  </p>
                </div>
              )}

              <dl className="mt-5 grid gap-4 border-t border-slate-200 pt-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Scheduled window
                  </dt>
                  <dd className="mt-1 text-slate-900">
                    {new Date(booking.scheduledStart).toLocaleString()} -{' '}
                    {new Date(booking.scheduledEnd).toLocaleTimeString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Price ({booking.priceType})
                  </dt>
                  <dd className="mt-1 font-semibold text-slate-900">
                    INR{' '}
                    {Number(
                      booking.finalPrice ?? booking.estimatedPrice,
                    ).toFixed(2)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Service address
                  </dt>
                  <dd className="mt-1 text-slate-800">
                    <span className="font-medium">
                      {booking.addressSnapshot.label}
                    </span>
                    <br />
                    {booking.addressSnapshot.line1}
                    {booking.addressSnapshot.line2
                      ? `, ${booking.addressSnapshot.line2}`
                      : ''}
                    <br />
                    {booking.addressSnapshot.city},{' '}
                    {booking.addressSnapshot.state}{' '}
                    {booking.addressSnapshot.pincode}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Assigned provider
                  </dt>
                  <dd className="mt-1 text-slate-800">
                    {booking.providerName ?? 'Waiting for provider assignment'}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-slate-200 pt-4">
                <h2 className="text-xs font-medium uppercase text-slate-500">
                  Problem description
                </h2>
                <p className="mt-1 text-sm text-slate-800">
                  {booking.problemDescription}
                </p>
              </div>

              {booking.cancelReason && (
                <div className="mt-4 rounded-md bg-slate-100 p-3 text-xs text-slate-700">
                  Cancellation reason: {booking.cancelReason}
                </div>
              )}

              {booking.status === 'COMPLETED' && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <Link
                    to={`/bookings/${booking.id}/invoice`}
                    className="inline-block rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    View Invoice
                  </Link>
                </div>
              )}
            </section>

            {booking.status === 'COMPLETED' && (
              <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  {review ? 'Your Rating' : 'Rate this service'}
                </h2>
                {review ? (
                  <div className="mt-3 space-y-1 text-sm">
                    <p className="font-semibold text-slate-900">
                      Rating: {review.rating} / 5
                    </p>
                    {review.comment && (
                      <p className="text-slate-700">{review.comment}</p>
                    )}
                    <p className="text-xs text-slate-500">
                      Submitted {new Date(review.createdAt).toLocaleString()}
                    </p>
                  </div>
                ) : reviewLoading ? (
                  <p className="mt-2 text-xs text-slate-600">
                    Checking review status...
                  </p>
                ) : (
                  <form
                    onSubmit={reviewForm.handleSubmit((values) =>
                      reviewMutation.mutate(values),
                    )}
                    className="mt-3 space-y-3"
                  >
                    <div>
                      <label
                        htmlFor="review-rating"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Rating (1 to 5 stars)
                      </label>
                      <select
                        id="review-rating"
                        {...reviewForm.register('rating', {
                          valueAsNumber: true,
                        })}
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      >
                        <option value={5}>5 stars - Excellent</option>
                        <option value={4}>4 stars - Good</option>
                        <option value={3}>3 stars - Average</option>
                        <option value={2}>2 stars - Fair</option>
                        <option value={1}>1 star - Poor</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="review-comment"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Comment (optional)
                      </label>
                      <textarea
                        id="review-comment"
                        rows={3}
                        placeholder="Share feedback on punctuality and service quality..."
                        {...reviewForm.register('comment')}
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                      {reviewForm.formState.errors.comment && (
                        <p className="mt-1 text-xs text-red-600">
                          {reviewForm.formState.errors.comment.message}
                        </p>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={reviewMutation.isPending}
                      className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                    >
                      {reviewMutation.isPending
                        ? 'Submitting...'
                        : 'Submit review'}
                    </button>
                  </form>
                )}
              </section>
            )}

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Status Timeline
              </h2>
              <ol className="mt-4 space-y-3 border-l-2 border-slate-200 pl-4">
                {booking.history.map((entry) => (
                  <li key={entry.id} className="text-xs">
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

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                Problem Photos ({booking.images.length}/5)
              </h2>
              {booking.images.length === 0 ? (
                <p className="mt-2 text-xs text-slate-600">
                  No photos uploaded for this booking.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {booking.images.map((img) => (
                    <li
                      key={img.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {img.originalName} ({Math.ceil(img.sizeBytes / 1024)}{' '}
                        KB)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void downloadBookingImage(
                              booking.id,
                              img.id,
                              img.originalName,
                            );
                          }}
                          className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Download
                        </button>
                        {canDeletePhotos && (
                          <button
                            type="button"
                            disabled={deleteImageMutation.isPending}
                            onClick={() => deleteImageMutation.mutate(img.id)}
                            className="rounded border border-red-300 px-2.5 py-1 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {canUploadMorePhotos && (
                <form
                  onSubmit={handlePhotoSubmit}
                  className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4"
                >
                  <input
                    type="file"
                    aria-label="Upload problem photo"
                    accept="image/png,image/jpeg,application/pdf"
                    onChange={(e) =>
                      setSelectedPhoto(e.target.files?.[0] ?? null)
                    }
                    className="text-xs text-slate-700"
                  />
                  <button
                    type="submit"
                    disabled={uploadMutation.isPending}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                  >
                    {uploadMutation.isPending ? 'Uploading...' : 'Upload photo'}
                  </button>
                </form>
              )}
            </section>

            {canCancel && (
              <section className="rounded-xl border border-red-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-slate-900">
                  Cancel Booking
                </h2>
                <form
                  onSubmit={handleSubmit((values) =>
                    cancelMutation.mutate(values.reason),
                  )}
                  className="mt-3 space-y-3"
                >
                  <div>
                    <label
                      htmlFor="cancel-reason"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Reason for cancellation
                    </label>
                    <input
                      id="cancel-reason"
                      type="text"
                      placeholder="Need to reschedule"
                      {...register('reason')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    {errors.reason && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.reason.message}
                      </p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={cancelMutation.isPending}
                    className="rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {cancelMutation.isPending
                      ? 'Cancelling...'
                      : 'Cancel booking'}
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
