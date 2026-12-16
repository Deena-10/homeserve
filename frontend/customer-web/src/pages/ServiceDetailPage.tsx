import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { CustomerLayout } from '../components/CustomerLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import { createBooking, uploadBookingImage } from '../lib/bookingApi';
import { fetchPublicService, formatServicePrice } from '../lib/catalogApi';
import { fetchApprovedProviders } from '../lib/providerApi';
import { fetchMyAddresses } from '../lib/userApi';
import { useAuthStore } from '../store/authStore';

const bookingSchema = z.object({
  scheduledStart: z
    .string()
    .min(1, 'Please select a date and time')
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

export function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [cityFilter, setCityFilter] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [bookingError, setBookingError] = useState<string | null>(null);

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
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      scheduledStart: '',
      addressId: '',
      description: '',
    },
  });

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
      navigate(`/bookings/${created.id}`);
    },
    onError: (err) => {
      setBookingError(
        extractApiErrorMessage(err, 'Unable to create booking right now.'),
      );
    },
  });

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          to="/services"
          className="inline-block text-xs font-medium text-slate-700 underline hover:text-slate-900"
        >
          Back to services
        </Link>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading service details...</p>
        )}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6">
            <h1 className="text-lg font-semibold text-red-900">
              Service unavailable
            </h1>
            <p className="mt-1 text-sm text-red-700">
              This service could not be found or is currently inactive.
            </p>
          </div>
        )}

        {service && (
          <>
            <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {service.categoryName}
              </p>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">
                {service.name}
              </h1>
              {service.description && (
                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  {service.description}
                </p>
              )}

              <dl className="mt-6 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Pricing
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900">
                    {formatServicePrice(service)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Pricing model
                  </dt>
                  <dd className="mt-1 text-sm text-slate-800">
                    {service.pricingType}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase text-slate-500">
                    Estimated duration
                  </dt>
                  <dd className="mt-1 text-sm text-slate-800">
                    {service.durationMinutes
                      ? `${service.durationMinutes} minutes`
                      : 'Depends on scope'}
                  </dd>
                </div>
              </dl>
            </article>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Verified Providers
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Approved professionals offering this service.
                  </p>
                </div>
                <input
                  type="search"
                  aria-label="Filter providers by city"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  placeholder="Filter by city..."
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                />
              </div>

              {providersLoading && (
                <p className="mt-4 text-sm text-slate-600">
                  Loading providers...
                </p>
              )}

              {providersError && (
                <p className="mt-4 text-sm text-red-600">
                  Unable to load providers right now.
                </p>
              )}

              {providersPage && providersPage.content.length === 0 && (
                <p className="mt-4 text-sm text-slate-600">
                  No verified providers available for this service yet.
                </p>
              )}

              {providersPage && providersPage.content.length > 0 && (
                <div className="mt-4 space-y-3">
                  {providersPage.content.map((provider) => {
                    const matchedService = provider.services.find(
                      (s) => s.serviceId === service.id,
                    );
                    return (
                      <article
                        key={provider.id}
                        className="rounded-lg border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {provider.displayName}
                            </h3>
                            <p className="text-xs text-slate-600">
                              {provider.city} - {provider.experienceYears} yrs
                              experience - Radius {provider.serviceRadiusKm} km
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                provider.online
                                  ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800'
                                  : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700'
                              }
                            >
                              {provider.online ? 'Online' : 'Offline'}
                            </span>
                            <span className="text-xs font-medium text-slate-800">
                              Rating:{' '}
                              {provider.ratingCount > 0
                                ? `${Number(provider.ratingAvg).toFixed(1)} (${provider.ratingCount})`
                                : 'New'}
                            </span>
                          </div>
                        </div>
                        {provider.bio && (
                          <p className="mt-2 text-xs text-slate-700">
                            {provider.bio}
                          </p>
                        )}
                        {provider.services.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {provider.services.map((svc) => (
                              <span
                                key={svc.serviceId}
                                className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                              >
                                {svc.serviceName}
                                {svc.categoryName
                                  ? ` (${svc.categoryName})`
                                  : ''}
                              </span>
                            ))}
                          </div>
                        )}
                        {matchedService?.customPrice != null && (
                          <p className="mt-2 text-xs font-medium text-slate-900">
                            {matchedService.serviceName} rate: INR{' '}
                            {Number(matchedService.customPrice).toFixed(2)}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">
                Book This Service
              </h2>
              {!isCustomer && (
                <div className="mt-3 text-sm text-slate-700">
                  <p>Sign in with a customer account to request a booking.</p>
                  <Link
                    to="/login"
                    className="mt-3 inline-block rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
                  >
                    Sign in to book
                  </Link>
                </div>
              )}

              {isCustomer && addressesLoading && (
                <p className="mt-3 text-sm text-slate-600">
                  Loading saved addresses...
                </p>
              )}

              {isCustomer && addressesError && (
                <p className="mt-3 text-sm text-red-600">
                  Unable to load your saved addresses.
                </p>
              )}

              {isCustomer && addresses && addresses.length === 0 && (
                <div className="mt-3 text-sm text-slate-700">
                  <p>Add a saved address before booking a home service.</p>
                  <Link
                    to="/addresses"
                    className="mt-3 inline-block rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
                  >
                    Add address
                  </Link>
                </div>
              )}

              {isCustomer && addresses && addresses.length > 0 && (
                <form
                  onSubmit={handleSubmit((values) => {
                    if (selectedFiles.length > 5) {
                      setBookingError('At most 5 problem photos are allowed.');
                      return;
                    }
                    setBookingError(null);
                    bookingMutation.mutate(values);
                  })}
                  className="mt-4 space-y-4"
                >
                  <div>
                    <label
                      htmlFor="booking-scheduled-start"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Preferred date and time
                    </label>
                    <input
                      id="booking-scheduled-start"
                      type="datetime-local"
                      {...register('scheduledStart')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    {errors.scheduledStart && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.scheduledStart.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="booking-address"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Service address
                    </label>
                    <select
                      id="booking-address"
                      {...register('addressId')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    >
                      {addresses.map((address) => (
                        <option key={address.id} value={address.id}>
                          {address.label} - {address.line1}, {address.city}{' '}
                          {address.pincode}
                        </option>
                      ))}
                    </select>
                    {errors.addressId && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.addressId.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="booking-description"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Problem description
                    </label>
                    <textarea
                      id="booking-description"
                      rows={3}
                      placeholder="Describe the issue and any access notes..."
                      {...register('description')}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                    {errors.description && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.description.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="booking-photos"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Problem photos (optional, up to 5 PNG/JPEG/PDF files)
                    </label>
                    <input
                      id="booking-photos"
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,application/pdf"
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        setSelectedFiles(files.slice(0, 5));
                      }}
                      className="mt-1 block w-full text-xs text-slate-700"
                    />
                    {selectedFiles.length > 0 && (
                      <p className="mt-1 text-xs text-slate-600">
                        Selected {selectedFiles.length}{' '}
                        {selectedFiles.length === 1 ? 'file' : 'files'}.
                      </p>
                    )}
                  </div>

                  {bookingError && (
                    <p
                      role="alert"
                      className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
                    >
                      {bookingError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={bookingMutation.isPending}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                  >
                    {bookingMutation.isPending
                      ? 'Submitting booking...'
                      : 'Request booking'}
                  </button>
                </form>
              )}
            </section>
          </>
        )}
      </div>
    </CustomerLayout>
  );
}
