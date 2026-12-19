import { useState, type FormEvent } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Download,
  FileImage,
  FileText,
  KeyRound,
  MapPin,
  Receipt,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { CustomerLayout } from '../components/CustomerLayout';
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert';
import { Avatar } from '../components/ui/avatar';
import { Badge } from '../components/ui/badge';
import { Breadcrumb } from '../components/ui/breadcrumb';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { ErrorState } from '../components/ui/error-state';
import { FormField } from '../components/ui/form-field';
import { Input } from '../components/ui/input';
import { RatingStars } from '../components/ui/rating-stars';
import { Skeleton } from '../components/ui/skeleton';
import { Textarea } from '../components/ui/textarea';
import { Timeline } from '../components/ui/timeline';
import { toast } from '../components/ui/toast';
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
import {
  formatDateTimeIst,
  formatInr,
  formatPricingTypeLabel,
  formatTimeIst,
  getBookingStatusMeta,
} from '../lib/format';
import type { BookingImageDto } from '../types/booking';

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
  const [otpCopied, setOtpCopied] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [pendingCancelReason, setPendingCancelReason] = useState('');
  const [photoToDelete, setPhotoToDelete] = useState<BookingImageDto | null>(
    null,
  );
  const [selectedRating, setSelectedRating] = useState(5);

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
      toast.success('Thank you for your review.');
      setSelectedRating(5);
      reviewForm.reset({ rating: 5, comment: '' });
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(
        err,
        'Unable to submit review right now.',
      );
      setActionMessage(null);
      setActionError(msg);
      toast.error(msg);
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
      toast.success('Booking cancelled.');
      setCancelDialogOpen(false);
      setPendingCancelReason('');
      reset();
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(
        err,
        'Unable to update booking right now.',
      );
      setActionMessage(null);
      setActionError(msg);
      toast.error(msg);
      setCancelDialogOpen(false);
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadBookingImage(id ?? '', file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['booking-detail', id] });
      setSelectedPhoto(null);
      setActionError(null);
      setActionMessage('Photo uploaded.');
      toast.success('Photo uploaded.');
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(
        err,
        'Unable to update booking right now.',
      );
      setActionMessage(null);
      setActionError(msg);
      toast.error(msg);
    },
  });

  const deleteImageMutation = useMutation({
    mutationFn: (imageId: string) => deleteBookingImage(id ?? '', imageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['booking-detail', id] });
      setPhotoToDelete(null);
      setActionError(null);
      setActionMessage('Photo deleted.');
      toast.success('Photo deleted.');
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(
        err,
        'Unable to delete photo right now.',
      );
      setActionMessage(null);
      setActionError(msg);
      toast.error(msg);
      setPhotoToDelete(null);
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

  const handleCopyOtp = async (otp: string) => {
    try {
      await navigator.clipboard?.writeText(otp);
      setOtpCopied(true);
      toast.success('Completion OTP copied');
      window.setTimeout(() => setOtpCopied(false), 2000);
    } catch {
      toast.info(`Completion OTP: ${otp}`);
    }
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

  const statusMeta = booking ? getBookingStatusMeta(booking.status) : null;

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Breadcrumb
            items={[
              { label: 'Home', to: '/' },
              { label: 'My Bookings', to: '/bookings' },
              { label: booking?.serviceName ?? 'Booking details' },
            ]}
          />
          <Button asChild variant="ghost" size="sm">
            <Link to="/bookings">
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Back to my bookings
            </Link>
          </Button>
        </div>

        {isLoading && (
          <div className="space-y-4" aria-label="Loading booking details">
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-56 w-full rounded-xl" />
          </div>
        )}

        {isError && (
          <ErrorState
            title="Booking unavailable"
            message="This booking could not be loaded."
            onRetry={() => {
              void refetch();
            }}
          />
        )}

        {booking && (
          <>
            {actionMessage && (
              <Alert variant="success">
                <AlertTitle>Updated</AlertTitle>
                <AlertDescription>{actionMessage}</AlertDescription>
              </Alert>
            )}
            {actionError && (
              <Alert variant="danger">
                <AlertTitle>Action could not complete</AlertTitle>
                <AlertDescription>{actionError}</AlertDescription>
              </Alert>
            )}

            <Card>
              <CardHeader className="border-b border-border pb-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Badge variant="outline">{booking.categoryName}</Badge>
                    <CardTitle className="mt-2 text-2xl">
                      {booking.serviceName}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      Scheduled on {formatDateTimeIst(booking.scheduledStart)} (
                      {booking.addressSnapshot.city})
                    </CardDescription>
                  </div>
                  {statusMeta && (
                    <Badge variant={statusMeta.variant} className="text-xs">
                      {statusMeta.label}
                    </Badge>
                  )}
                </div>

                {booking.completionOtp && (
                  <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-warning/30 bg-warning-subtle p-4 text-warning-subtle-foreground sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-warning-subtle-foreground">
                        <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
                        Completion OTP
                      </p>
                      <p className="font-mono text-2xl font-bold tracking-widest text-foreground">
                        {booking.completionOtp}
                      </p>
                      <p className="text-xs text-warning-subtle-foreground">
                        Share this 6-digit code with your provider only after
                        the work is finished.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void handleCopyOtp(booking.completionOtp ?? '');
                      }}
                    >
                      {otpCopied ? (
                        <>
                          <Check aria-hidden="true" className="h-3.5 w-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                          Copy OTP
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-5 pt-6">
                <dl className="grid gap-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                      Scheduled window (IST)
                    </dt>
                    <dd className="mt-1 font-medium text-foreground">
                      {formatDateTimeIst(booking.scheduledStart)} –{' '}
                      {formatTimeIst(booking.scheduledEnd)}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Receipt aria-hidden="true" className="h-3.5 w-3.5" />
                      Price ({formatPricingTypeLabel(booking.priceType)})
                    </dt>
                    <dd className="mt-1 text-base font-bold text-foreground">
                      {formatInr(booking.finalPrice ?? booking.estimatedPrice)}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <MapPin aria-hidden="true" className="h-3.5 w-3.5" />
                      Service address
                    </dt>
                    <dd className="mt-1 text-foreground">
                      <span className="font-semibold">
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
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Assigned provider
                    </dt>
                    <dd className="mt-1.5">
                      {booking.providerName ? (
                        <div className="inline-flex items-center gap-2.5 rounded-lg border border-border bg-muted/50 px-3 py-2">
                          <Avatar name={booking.providerName} size="sm" />
                          <div>
                            <p className="text-sm font-semibold text-foreground">
                              {booking.providerName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Verified specialist
                            </p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          Waiting for provider assignment
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-border pt-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Problem description
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                    {booking.problemDescription}
                  </p>
                </div>

                {booking.cancelReason && (
                  <Alert variant="warning">
                    <AlertTitle>Booking cancelled</AlertTitle>
                    <AlertDescription>
                      Cancellation reason: {booking.cancelReason}
                    </AlertDescription>
                  </Alert>
                )}

                {booking.status === 'COMPLETED' && (
                  <div className="border-t border-border pt-4">
                    <Button asChild variant="outline">
                      <Link to={`/bookings/${booking.id}/invoice`}>
                        <FileText aria-hidden="true" className="h-4 w-4" />
                        View Invoice
                      </Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {booking.status === 'COMPLETED' && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">
                    {review ? 'Your Rating' : 'Rate this service'}
                  </CardTitle>
                  <CardDescription>
                    {review
                      ? 'Your submitted feedback helps other homeowners choose specialists.'
                      : 'Share how the visit went once the specialist completes the job.'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {review ? (
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-3">
                        <RatingStars value={review.rating} readOnly size="md" />
                        <span className="font-semibold text-foreground">
                          Rating: {review.rating} / 5
                        </span>
                      </div>
                      {review.comment && (
                        <p className="text-foreground">{review.comment}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Submitted {formatDateTimeIst(review.createdAt)}
                      </p>
                    </div>
                  ) : reviewLoading ? (
                    <Skeleton className="h-24 w-full rounded-lg" />
                  ) : (
                    <form
                      onSubmit={(e) => {
                        void reviewForm.handleSubmit((values) =>
                          reviewMutation.mutate(values),
                        )(e);
                      }}
                      className="space-y-4"
                      noValidate
                    >
                      <div className="space-y-1.5">
                        <label
                          htmlFor="review-rating-select"
                          className="block text-sm font-medium text-foreground"
                        >
                          Rating
                        </label>
                        <div className="flex flex-wrap items-center gap-3">
                          <RatingStars
                            value={selectedRating}
                            readOnly={false}
                            label="Rating stars"
                            size="lg"
                            onChange={(val) => {
                              setSelectedRating(val);
                              reviewForm.setValue('rating', val, {
                                shouldValidate: true,
                              });
                            }}
                          />
                          <select
                            id="review-rating-select"
                            aria-label="Rating (1 to 5 stars)"
                            value={selectedRating}
                            onChange={(e) => {
                              const next = Number(e.target.value);
                              setSelectedRating(next);
                              reviewForm.setValue('rating', next, {
                                shouldValidate: true,
                              });
                            }}
                            className="h-9 rounded-md border border-input bg-surface px-3 text-sm text-foreground"
                          >
                            <option value={5}>5 stars - Excellent</option>
                            <option value={4}>4 stars - Good</option>
                            <option value={3}>3 stars - Average</option>
                            <option value={2}>2 stars - Fair</option>
                            <option value={1}>1 star - Poor</option>
                          </select>
                        </div>
                      </div>

                      <FormField
                        label="Comment (optional)"
                        htmlFor="review-comment"
                        error={reviewForm.formState.errors.comment?.message}
                      >
                        <Textarea
                          id="review-comment"
                          rows={3}
                          placeholder="Share feedback on punctuality and service quality..."
                          {...reviewForm.register('comment')}
                        />
                      </FormField>

                      <Button type="submit" loading={reviewMutation.isPending}>
                        Submit review
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Status Timeline</CardTitle>
                <CardDescription>
                  Live activity log from request creation through completion.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Timeline
                  items={booking.history.map((entry, idx) => ({
                    id: entry.id,
                    title: entry.fromStatus
                      ? `${getBookingStatusMeta(entry.fromStatus).label} -> ${getBookingStatusMeta(entry.toStatus).label}`
                      : getBookingStatusMeta(entry.toStatus).label,
                    description: entry.note,
                    timestamp: formatDateTimeIst(entry.changedAt),
                    active: idx === booking.history.length - 1,
                  }))}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Problem Photos ({booking.images.length}/5)
                </CardTitle>
                <CardDescription>
                  Attach PNG, JPEG, or PDF files up to 5 MB to help your
                  specialist prepare.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {booking.images.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No photos uploaded for this booking.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {booking.images.map((img) => (
                      <li
                        key={img.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <FileImage
                            aria-hidden="true"
                            className="h-4 w-4 text-primary"
                          />
                          <span className="font-medium text-foreground">
                            {img.originalName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            ({Math.ceil(img.sizeBytes / 1024)} KB)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              void downloadBookingImage(
                                booking.id,
                                img.id,
                                img.originalName,
                              );
                            }}
                          >
                            <Download
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                            />
                            Download
                          </Button>
                          {canDeletePhotos && (
                            <Button
                              type="button"
                              size="sm"
                              variant="danger"
                              disabled={deleteImageMutation.isPending}
                              onClick={() => setPhotoToDelete(img)}
                            >
                              <Trash2
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                              Delete
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                {canUploadMorePhotos && (
                  <form
                    onSubmit={handlePhotoSubmit}
                    className="flex flex-wrap items-center gap-3 border-t border-border pt-4"
                  >
                    <Input
                      type="file"
                      aria-label="Upload problem photo"
                      accept="image/png,image/jpeg,application/pdf"
                      onChange={(e) =>
                        setSelectedPhoto(e.target.files?.[0] ?? null)
                      }
                      className="max-w-xs cursor-pointer text-xs"
                    />
                    <Button type="submit" loading={uploadMutation.isPending}>
                      <Upload aria-hidden="true" className="h-4 w-4" />
                      Upload photo
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            {canCancel && (
              <Card className="border-danger/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg text-danger">
                    <ShieldAlert aria-hidden="true" className="h-5 w-5" />
                    Cancel Booking
                  </CardTitle>
                  <CardDescription>
                    Need to change plans? Provide a short reason before
                    cancelling.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      void handleSubmit((values) => {
                        setPendingCancelReason(values.reason);
                        setCancelDialogOpen(true);
                      })(e);
                    }}
                    className="space-y-4"
                    noValidate
                  >
                    <FormField
                      label="Reason for cancellation"
                      htmlFor="cancel-reason"
                      error={errors.reason?.message}
                      required
                    >
                      <Input
                        id="cancel-reason"
                        type="text"
                        placeholder="Need to reschedule"
                        {...register('reason')}
                      />
                    </FormField>
                    <Button
                      type="submit"
                      variant="danger"
                      loading={cancelMutation.isPending}
                    >
                      Cancel booking
                    </Button>
                  </form>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>

      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm booking cancellation</DialogTitle>
            <DialogDescription>
              This action cannot be undone. Are you sure you want to cancel{' '}
              {booking?.serviceName ?? 'this booking'}?
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-sm text-foreground">
            Reason: {pendingCancelReason}
          </p>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelDialogOpen(false)}
            >
              Keep booking
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate(pendingCancelReason)}
            >
              Confirm cancellation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(photoToDelete)}
        onOpenChange={(open) => {
          if (!open) {
            setPhotoToDelete(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete problem photo</DialogTitle>
            <DialogDescription>
              Remove {photoToDelete?.originalName ?? 'this file'} from your
              booking?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPhotoToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleteImageMutation.isPending}
              onClick={() => {
                if (photoToDelete) {
                  deleteImageMutation.mutate(photoToDelete.id);
                }
              }}
            >
              Confirm delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </CustomerLayout>
  );
}
