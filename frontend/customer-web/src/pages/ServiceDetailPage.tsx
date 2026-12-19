import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Lock,
  MapPin,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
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
import { EmptyState } from '../components/ui/empty-state';
import { ErrorState } from '../components/ui/error-state';
import { FormField } from '../components/ui/form-field';
import { Input } from '../components/ui/input';
import { RadioGroup, RadioGroupItem } from '../components/ui/radio-group';
import { RatingStars } from '../components/ui/rating-stars';
import { Skeleton } from '../components/ui/skeleton';
import { Stepper, type StepItem } from '../components/ui/stepper';
import { Textarea } from '../components/ui/textarea';
import { toast } from '../components/ui/toast';
import { extractApiErrorMessage } from '../lib/authApi';
import { createBooking, uploadBookingImage } from '../lib/bookingApi';
import { fetchPublicService } from '../lib/catalogApi';
import {
  formatDateTimeIst,
  formatInr,
  formatPricingTypeLabel,
  formatServicePriceLabel,
} from '../lib/format';
import { fetchApprovedProviders } from '../lib/providerApi';
import { fetchMyAddresses } from '../lib/userApi';
import { useAuthStore } from '../store/authStore';
import type { BookingDetail } from '../types/booking';

const bookingSchema = z.object({
  scheduledStart: z
    .string()
    .min(1, 'Please select a preferred date and time')
    .refine((value) => {
      const parsed = new Date(value);
      return !Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now();
    }, 'Scheduled time must be in the future')
    .refine((value) => {
      const parsed = new Date(value);
      const maxTime = Date.now() + 60 * 24 * 60 * 60 * 1000;
      return !Number.isNaN(parsed.getTime()) && parsed.getTime() <= maxTime;
    }, 'Scheduled time must be within 60 days'),
  addressId: z.string().min(1, 'Please select a service address'),
  description: z
    .string()
    .trim()
    .min(5, 'Describe the issue in at least 5 characters')
    .max(1000, 'Description must be at most 1000 characters'),
});

type BookingFormValues = z.infer<typeof bookingSchema>;

const BOOKING_STEPS: StepItem[] = [
  { id: 'time', label: 'Service & time', description: 'Pick slot' },
  { id: 'address', label: 'Address', description: 'Visit location' },
  { id: 'details', label: 'Details & photos', description: 'Describe issue' },
  { id: 'confirm', label: 'Confirm', description: 'Review & request' },
];

export function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const bookingSectionRef = useRef<HTMLDivElement | null>(null);
  const [cityFilter, setCityFilter] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [preferredProviderName, setPreferredProviderName] = useState<
    string | null
  >(null);
  const [confirmedBooking, setConfirmedBooking] =
    useState<BookingDetail | null>(null);

  const accessToken = useAuthStore((state) => state.accessToken);
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const user = useAuthStore((state) => state.user);
  const isCustomer = Boolean(
    accessToken && refreshToken && user?.role === 'CUSTOMER',
  );

  const {
    data: service,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public-service', id],
    queryFn: () => fetchPublicService(id ?? ''),
    enabled: Boolean(id),
    retry: false,
  });

  const {
    data: providersPage,
    isLoading: providersLoading,
    isError: providersError,
    refetch: refetchProviders,
  } = useQuery({
    queryKey: ['public-service-providers', id, cityFilter],
    queryFn: () => fetchApprovedProviders(id ?? '', cityFilter),
    enabled: Boolean(id && service),
    retry: false,
  });

  const {
    data: addresses,
    isLoading: addressesLoading,
    isError: addressesError,
    refetch: refetchAddresses,
  } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: fetchMyAddresses,
    enabled: isCustomer,
    retry: false,
  });

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    control,
    trigger,
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      scheduledStart: '',
      addressId: '',
      description: '',
    },
  });

  const watchedAddressId = useWatch({ control, name: 'addressId' });
  const watchedStart = useWatch({ control, name: 'scheduledStart' });
  const watchedDescription = useWatch({ control, name: 'description' });

  useEffect(() => {
    if (addresses && addresses.length > 0 && !getValues('addressId')) {
      const preferred = addresses.find((a) => a.isDefault) ?? addresses[0];
      if (preferred) {
        setValue('addressId', preferred.id);
      }
    }
  }, [addresses, getValues, setValue]);

  const bookingMutation = useMutation({
    mutationFn: async (values: BookingFormValues) => {
      if (!service) {
        throw new Error('Service is required');
      }
      if (selectedFiles.length > 5) {
        throw new Error('At most 5 photos can be attached');
      }
      const created = await createBooking({
        serviceId: service.id,
        scheduledStart: new Date(values.scheduledStart).toISOString(),
        addressId: values.addressId,
        description: values.description.trim(),
      });
      for (const file of selectedFiles) {
        await uploadBookingImage(created.id, file);
      }
      return created;
    },
    onSuccess: (created) => {
      setBookingError(null);
      setConfirmedBooking(created);
      toast.success('Booking requested successfully.');
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(
        err,
        'Unable to create booking right now.',
      );
      setBookingError(msg);
      toast.error(msg);
    },
  });

  const handleNextStep = async () => {
    if (step === 0) {
      const valid = await trigger('scheduledStart');
      if (valid) {
        setStep(1);
      }
    } else if (step === 1) {
      const valid = await trigger('addressId');
      if (valid) {
        setStep(2);
      }
    } else if (step === 2) {
      const valid = await trigger('description');
      if (valid) {
        setStep(3);
      }
    }
  };

  const handleFocusBooking = (providerName?: string) => {
    if (providerName) {
      setPreferredProviderName(providerName);
    }
    bookingSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleCopyOtp = async (otp: string) => {
    try {
      await navigator.clipboard.writeText(otp);
      toast.success('Completion OTP copied.');
    } catch {
      toast.info(`Your completion OTP is ${otp}`);
    }
  };

  const selectedAddress = addresses?.find((a) => a.id === watchedAddressId);

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: 'Home', to: '/' },
            { label: 'Services', to: '/services' },
            { label: service?.name ?? 'Service detail' },
          ]}
        />

        {isLoading && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <Skeleton className="h-56 w-full rounded-xl" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </div>
            <div className="lg:col-span-5">
              <Skeleton className="h-80 w-full rounded-xl" />
            </div>
          </div>
        )}

        {isError && (
          <ErrorState
            title="Service unavailable"
            message="This service could not be found or is currently inactive."
            onRetry={() => {
              void refetch();
            }}
          />
        )}

        {service && (
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <Card>
                <CardHeader className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{service.categoryName}</Badge>
                    <Badge variant="outline">
                      {formatPricingTypeLabel(service.pricingType)}
                    </Badge>
                  </div>
                  <CardTitle className="text-2xl sm:text-3xl">
                    {service.name}
                  </CardTitle>
                  {service.description && (
                    <CardDescription className="text-base leading-relaxed">
                      {service.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-5">
                  <dl className="grid gap-4 rounded-xl border border-border bg-background p-4 sm:grid-cols-3">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Base Rate
                      </dt>
                      <dd className="mt-1 text-base font-bold text-foreground">
                        {formatServicePriceLabel(service)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Pricing Model
                      </dt>
                      <dd className="mt-1 text-sm font-medium text-foreground">
                        {formatPricingTypeLabel(service.pricingType)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Est. Duration
                      </dt>
                      <dd className="mt-1 flex items-center gap-1.5 text-sm font-medium text-foreground">
                        <Clock
                          aria-hidden="true"
                          className="h-4 w-4 text-muted-foreground"
                        />
                        <span>
                          {service.durationMinutes
                            ? `${service.durationMinutes} minutes`
                            : 'Depends on scope'}
                        </span>
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-2.5">
                    <h2 className="text-sm font-semibold text-foreground">
                      What is included
                    </h2>
                    <ul className="grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                      <li className="flex items-start gap-2">
                        <ShieldCheck
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        />
                        <span>ID-verified specialist assignment</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Lock
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        />
                        <span>6-digit OTP confirmation before closure</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <FileText
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        />
                        <span>Locked INR quote snapshot &amp; invoice</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        />
                        <span>Pay on service after inspecting work</span>
                      </li>
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>Verified Professionals</CardTitle>
                    <CardDescription>
                      Approved specialists serving this category.
                    </CardDescription>
                  </div>
                  <div className="w-full sm:w-48">
                    <Input
                      type="search"
                      aria-label="Filter providers by city"
                      value={cityFilter}
                      onChange={(e) => setCityFilter(e.target.value)}
                      placeholder="Filter by city..."
                    />
                  </div>
                </CardHeader>

                <CardContent>
                  {providersLoading && (
                    <div className="space-y-3">
                      <Skeleton className="h-24 w-full" />
                      <Skeleton className="h-24 w-full" />
                    </div>
                  )}

                  {providersError && (
                    <ErrorState
                      title="Could not load professionals"
                      message="Please try again to view available specialists."
                      onRetry={() => {
                        void refetchProviders();
                      }}
                    />
                  )}

                  {providersPage && providersPage.content.length === 0 && (
                    <EmptyState
                      title="No verified providers found"
                      description="Try clearing the city filter or submit your request for platform assignment."
                    />
                  )}

                  {providersPage && providersPage.content.length > 0 && (
                    <div className="space-y-3">
                      {providersPage.content.map((provider) => {
                        const matchedService = provider.services.find(
                          (item) => item.serviceId === service.id,
                        );
                        return (
                          <article
                            key={provider.id}
                            className="flex flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-start sm:justify-between"
                          >
                            <div className="flex items-start gap-3">
                              <Avatar name={provider.displayName} size="md" />
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="text-sm font-semibold text-foreground">
                                    {provider.displayName}
                                  </h3>
                                  <Badge
                                    variant={
                                      provider.online ? 'success' : 'outline'
                                    }
                                  >
                                    {provider.online ? 'Online' : 'Offline'}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <RatingStars
                                    value={Number(provider.ratingAvg)}
                                    size="sm"
                                  />
                                  <span className="font-medium text-foreground">
                                    {Number(provider.ratingAvg).toFixed(1)}
                                  </span>
                                  <span>({provider.ratingCount} reviews)</span>
                                  <span>- {provider.experienceYears} yrs</span>
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin
                                      aria-hidden="true"
                                      className="h-3 w-3"
                                    />
                                    {provider.city}
                                  </span>
                                </div>
                                {provider.bio && (
                                  <p className="text-xs leading-relaxed text-muted-foreground">
                                    {provider.bio}
                                  </p>
                                )}
                                {matchedService?.customPrice != null && (
                                  <p className="text-xs font-semibold text-primary">
                                    Provider rate:{' '}
                                    {formatInr(
                                      Number(matchedService.customPrice),
                                    )}
                                  </p>
                                )}
                              </div>
                            </div>

                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleFocusBooking(provider.displayName)
                              }
                            >
                              Book
                            </Button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <aside
              ref={bookingSectionRef}
              aria-label="Booking request panel"
              className="lg:sticky lg:top-24 lg:col-span-5"
            >
              <Card className="shadow-md">
                <CardHeader className="border-b border-border pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>Book This Service</CardTitle>
                      <CardDescription>
                        {preferredProviderName
                          ? `Requesting service (noted interest in ${preferredProviderName})`
                          : 'Complete the steps below to schedule your visit.'}
                      </CardDescription>
                    </div>
                    <p className="text-base font-bold text-primary">
                      {formatServicePriceLabel(service)}
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="pt-5">
                  {!isCustomer && (
                    <div className="space-y-4">
                      <Alert variant="info">
                        <AlertTitle>Customer account required</AlertTitle>
                        <AlertDescription>
                          Sign in or register as a customer to choose your
                          address and confirm a booking time.
                        </AlertDescription>
                      </Alert>
                      <div className="grid grid-cols-2 gap-3">
                        <Button asChild>
                          <Link to="/login">Sign in</Link>
                        </Button>
                        <Button variant="outline" asChild>
                          <Link to="/register">Register</Link>
                        </Button>
                      </div>
                    </div>
                  )}

                  {isCustomer && addressesLoading && (
                    <div className="space-y-3">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-24 w-full" />
                    </div>
                  )}

                  {isCustomer && addressesError && (
                    <ErrorState
                      title="Could not load saved addresses"
                      message="Please retry to load your saved service locations."
                      onRetry={() => {
                        void refetchAddresses();
                      }}
                    />
                  )}

                  {isCustomer && addresses && addresses.length === 0 && (
                    <EmptyState
                      title="No saved addresses yet"
                      description="Add a home or office address before requesting a booking."
                      action={
                        <Button asChild>
                          <Link to="/addresses">Add address</Link>
                        </Button>
                      }
                    />
                  )}

                  {isCustomer && confirmedBooking && (
                    <div className="space-y-5">
                      <Alert variant="success">
                        <AlertTitle>Booking confirmed</AlertTitle>
                        <AlertDescription>
                          Your request for {confirmedBooking.serviceName} has
                          been sent to verified providers in{' '}
                          {confirmedBooking.city}.
                        </AlertDescription>
                      </Alert>

                      {confirmedBooking.completionOtp && (
                        <div className="rounded-xl border border-warning/30 bg-warning-subtle p-4 text-warning-subtle-foreground">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold uppercase tracking-wide">
                              Completion OTP
                            </span>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                if (confirmedBooking.completionOtp) {
                                  void handleCopyOtp(
                                    confirmedBooking.completionOtp,
                                  );
                                }
                              }}
                            >
                              <Copy
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                              Copy OTP
                            </Button>
                          </div>
                          <p className="mt-2 text-2xl font-bold tracking-widest">
                            {confirmedBooking.completionOtp}
                          </p>
                          <p className="mt-1 text-xs">
                            Share this 6-digit code only after work is finished.
                          </p>
                        </div>
                      )}

                      <dl className="space-y-2 rounded-lg border border-border bg-background p-4 text-sm">
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Scheduled</dt>
                          <dd className="font-medium text-foreground">
                            {formatDateTimeIst(confirmedBooking.scheduledStart)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">Estimated</dt>
                          <dd className="font-semibold text-foreground">
                            {formatInr(confirmedBooking.estimatedPrice)}
                          </dd>
                        </div>
                      </dl>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <Button asChild>
                          <Link to={`/bookings/${confirmedBooking.id}`}>
                            View booking details
                          </Link>
                        </Button>
                        <Button variant="outline" asChild>
                          <Link to="/bookings">All bookings</Link>
                        </Button>
                      </div>
                    </div>
                  )}

                  {isCustomer &&
                    !confirmedBooking &&
                    addresses &&
                    addresses.length > 0 && (
                      <form
                        onSubmit={handleSubmit((values) => {
                          if (selectedFiles.length > 5) {
                            setBookingError(
                              'At most 5 problem photos are allowed.',
                            );
                            return;
                          }
                          setBookingError(null);
                          bookingMutation.mutate(values);
                        })}
                        className="space-y-5"
                        noValidate
                      >
                        <Stepper
                          steps={BOOKING_STEPS}
                          currentStep={step}
                          onStepSelect={(nextStep) => setStep(nextStep)}
                        />

                        {step === 0 && (
                          <div className="space-y-4">
                            <div className="rounded-lg border border-border bg-background p-3.5 text-sm">
                              <p className="font-semibold text-foreground">
                                {service.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {service.categoryName} -{' '}
                                {formatServicePriceLabel(service)}
                              </p>
                            </div>

                            <FormField
                              label="Preferred date and time"
                              htmlFor="booking-scheduled-start"
                              hint="Times are in India Standard Time (IST), up to 60 days ahead."
                              error={errors.scheduledStart?.message}
                              required
                            >
                              <Input
                                id="booking-scheduled-start"
                                type="datetime-local"
                                aria-invalid={Boolean(errors.scheduledStart)}
                                {...register('scheduledStart')}
                              />
                            </FormField>

                            <Button
                              type="button"
                              className="w-full"
                              onClick={() => {
                                void handleNextStep();
                              }}
                            >
                              Continue to address
                              <ArrowRight
                                aria-hidden="true"
                                className="h-4 w-4"
                              />
                            </Button>
                          </div>
                        )}

                        {step === 1 && (
                          <div className="space-y-4">
                            <FormField
                              label="Select service address"
                              htmlFor="booking-address-group"
                              error={errors.addressId?.message}
                              required
                            >
                              <RadioGroup
                                id="booking-address-group"
                                aria-label="Service address"
                                value={watchedAddressId}
                                onValueChange={(value) =>
                                  setValue('addressId', value, {
                                    shouldValidate: true,
                                  })
                                }
                              >
                                {addresses.map((address) => (
                                  <label
                                    key={address.id}
                                    htmlFor={`addr-opt-${address.id}`}
                                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-background p-3 text-sm transition-colors hover:border-primary/40"
                                  >
                                    <RadioGroupItem
                                      id={`addr-opt-${address.id}`}
                                      value={address.id}
                                      className="mt-0.5"
                                    />
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                      <div className="flex items-center gap-2">
                                        <span className="font-semibold text-foreground">
                                          {address.label}
                                        </span>
                                        {address.isDefault && (
                                          <Badge variant="primary">
                                            Default
                                          </Badge>
                                        )}
                                      </div>
                                      <p className="text-xs text-muted-foreground">
                                        {address.line1}
                                        {address.line2
                                          ? `, ${address.line2}`
                                          : ''}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        {address.city}, {address.state}{' '}
                                        {address.pincode}
                                      </p>
                                    </div>
                                  </label>
                                ))}
                              </RadioGroup>
                            </FormField>

                            <div className="flex items-center justify-between gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setStep(0)}
                              >
                                <ArrowLeft
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                                Back
                              </Button>
                              <Button
                                type="button"
                                onClick={() => {
                                  void handleNextStep();
                                }}
                              >
                                Continue to details
                                <ArrowRight
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                              </Button>
                            </div>
                          </div>
                        )}

                        {step === 2 && (
                          <div className="space-y-4">
                            <FormField
                              label="Problem description"
                              htmlFor="booking-description"
                              hint="Mention symptoms, access notes, or appliance model."
                              error={errors.description?.message}
                              required
                            >
                              <Textarea
                                id="booking-description"
                                rows={4}
                                placeholder="Describe the issue and any access notes..."
                                aria-invalid={Boolean(errors.description)}
                                {...register('description')}
                              />
                            </FormField>

                            <FormField
                              label="Problem photos (optional, up to 5 PNG/JPEG/PDF)"
                              htmlFor="booking-photos"
                              hint="Clear photos help specialists bring the right parts."
                            >
                              <div className="rounded-lg border border-dashed border-input bg-background p-4">
                                <label
                                  htmlFor="booking-photos"
                                  className="flex cursor-pointer items-center gap-2 text-xs font-medium text-primary hover:underline"
                                >
                                  <Upload
                                    aria-hidden="true"
                                    className="h-4 w-4"
                                  />
                                  <span>Choose files to attach</span>
                                </label>
                                <input
                                  id="booking-photos"
                                  type="file"
                                  multiple
                                  accept="image/png,image/jpeg,application/pdf"
                                  onChange={(e) => {
                                    const files = Array.from(
                                      e.target.files ?? [],
                                    );
                                    setSelectedFiles(files.slice(0, 5));
                                  }}
                                  className="sr-only"
                                />
                                {selectedFiles.length > 0 && (
                                  <ul className="mt-3 space-y-1.5">
                                    {selectedFiles.map((file, idx) => (
                                      <li
                                        key={`${file.name}-${idx}`}
                                        className="flex items-center justify-between gap-2 rounded bg-surface px-2.5 py-1.5 text-xs"
                                      >
                                        <span className="truncate">
                                          {file.name}
                                        </span>
                                        <button
                                          type="button"
                                          aria-label={`Remove ${file.name}`}
                                          onClick={() =>
                                            setSelectedFiles((prev) =>
                                              prev.filter((_, i) => i !== idx),
                                            )
                                          }
                                          className="text-danger hover:opacity-80"
                                        >
                                          <Trash2
                                            aria-hidden="true"
                                            className="h-3.5 w-3.5"
                                          />
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </FormField>

                            <div className="flex items-center justify-between gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setStep(1)}
                              >
                                <ArrowLeft
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                                Back
                              </Button>
                              <Button
                                type="button"
                                onClick={() => {
                                  void handleNextStep();
                                }}
                              >
                                Review booking
                                <ArrowRight
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                              </Button>
                            </div>
                          </div>
                        )}

                        {step === 3 && (
                          <div className="space-y-4">
                            <div className="space-y-3 rounded-xl border border-border bg-background p-4 text-sm">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Service
                                </p>
                                <p className="font-semibold text-foreground">
                                  {service.name} (
                                  {formatServicePriceLabel(service)})
                                </p>
                              </div>
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Scheduled Time
                                </p>
                                <p className="font-medium text-foreground">
                                  {watchedStart
                                    ? formatDateTimeIst(
                                        new Date(watchedStart).toISOString(),
                                      )
                                    : 'Not set'}
                                </p>
                              </div>
                              {selectedAddress && (
                                <div>
                                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Visit Address
                                  </p>
                                  <p className="text-foreground">
                                    {selectedAddress.label} -{' '}
                                    {selectedAddress.line1},{' '}
                                    {selectedAddress.city}{' '}
                                    {selectedAddress.pincode}
                                  </p>
                                </div>
                              )}
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Issue Notes
                                </p>
                                <p className="text-muted-foreground">
                                  {watchedDescription}
                                </p>
                                {selectedFiles.length > 0 && (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {selectedFiles.length} attachment(s) ready
                                    to upload
                                  </p>
                                )}
                              </div>
                            </div>

                            {bookingError && (
                              <Alert variant="danger">
                                <AlertDescription>
                                  {bookingError}
                                </AlertDescription>
                              </Alert>
                            )}

                            <div className="flex items-center justify-between gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => setStep(2)}
                              >
                                <ArrowLeft
                                  aria-hidden="true"
                                  className="h-4 w-4"
                                />
                                Back
                              </Button>
                              <Button
                                type="submit"
                                loading={bookingMutation.isPending}
                              >
                                Request booking
                              </Button>
                            </div>
                          </div>
                        )}
                      </form>
                    )}
                </CardContent>
              </Card>
            </aside>
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
