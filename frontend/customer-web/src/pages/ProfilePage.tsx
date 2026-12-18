import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { CustomerLayout } from '../components/CustomerLayout';
import { ChangePasswordSection } from '../components/ChangePasswordSection';
import { RecentServicesSection } from '../components/RecentServicesSection';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  fetchMyAddresses,
  fetchMyProfile,
  updateMyProfile,
} from '../lib/userApi';
import type { UpdateProfilePayload } from '../types/user';

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(120, 'Name must be at most 120 characters'),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^(\+91)?[6-9]\d{9}$/.test(value),
      'Enter a valid 10-digit Indian mobile number',
    ),
  photoUrl: z
    .string()
    .trim()
    .max(500, 'Photo URL must be at most 500 characters'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const queryClient = useQueryClient();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    data: profile,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['my-profile'],
    queryFn: fetchMyProfile,
  });

  const {
    data: addresses,
    isLoading: addressesLoading,
    isError: addressesError,
  } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: fetchMyAddresses,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      phone: '',
      photoUrl: '',
    },
  });

  useEffect(() => {
    if (profile) {
      reset({
        name: profile.name,
        phone: profile.phone ?? '',
        photoUrl: profile.photoUrl ?? '',
      });
    }
  }, [profile, reset]);

  const mutation = useMutation({
    mutationFn: (payload: UpdateProfilePayload) => updateMyProfile(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['my-profile'], updated);
      setErrorMessage(null);
      setStatusMessage('Profile saved.');
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(extractApiErrorMessage(err, 'Failed to update profile'));
    },
  });

  const onSubmit = (values: ProfileFormValues) => {
    setStatusMessage(null);
    setErrorMessage(null);
    mutation.mutate({
      name: values.name,
      phone: values.phone === '' ? null : values.phone,
      photoUrl: values.photoUrl === '' ? null : values.photoUrl,
    });
  };

  return (
    <CustomerLayout>
      <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Keep your contact details up to date for service bookings.
        </p>

        {isLoading && (
          <p className="mt-6 text-sm text-slate-600">Loading profile...</p>
        )}

        {isError && (
          <div className="mt-6 rounded-md border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">Unable to load profile.</p>
            <button
              type="button"
              onClick={() => {
                void refetch();
              }}
              className="mt-2 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              Retry
            </button>
          </div>
        )}

        {profile && (
          <form
            onSubmit={(e) => {
              void handleSubmit(onSubmit)(e);
            }}
            className="mt-6 space-y-4"
            noValidate
          >
            <div>
              <label
                htmlFor="profile-email"
                className="block text-sm font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="profile-email"
                type="email"
                value={profile.email}
                disabled
                className="mt-1 w-full rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
              />
            </div>

            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-slate-700"
              >
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                {...register('name')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="block text-sm font-medium text-slate-700"
              >
                Phone number
              </label>
              <input
                id="profile-phone"
                type="tel"
                placeholder="9876543210"
                {...register('phone')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-photo-url"
                className="block text-sm font-medium text-slate-700"
              >
                Photo URL
              </label>
              <input
                id="profile-photo-url"
                type="url"
                placeholder="https://example.com/photo.jpg"
                {...register('photoUrl')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
              {errors.photoUrl && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.photoUrl.message}
                </p>
              )}
            </div>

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

            <button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {mutation.isPending ? 'Saving...' : 'Save profile'}
            </button>
          </form>
        )}

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Saved Addresses
              </h2>
              <p className="text-xs text-slate-600">
                Summary of addresses on your account.
              </p>
            </div>
            <Link
              to="/addresses"
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Manage addresses
            </Link>
          </div>

          {addressesLoading && (
            <p className="mt-3 text-sm text-slate-600">Loading addresses...</p>
          )}
          {addressesError && (
            <p className="mt-3 text-sm text-red-700">
              Could not load saved addresses.
            </p>
          )}
          {!addressesLoading && !addressesError && (
            <>
              <p className="mt-3 text-xs font-medium text-slate-700">
                {addresses && addresses.length > 0
                  ? `${addresses.length} saved ${addresses.length === 1 ? 'address' : 'addresses'}`
                  : 'No addresses saved yet.'}
              </p>
              {addresses && addresses.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {addresses.map((address) => (
                    <li
                      key={address.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {address.label}
                        </span>
                        {address.isDefault && (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">
                            Default
                          </span>
                        )}
                        <p className="text-slate-600">
                          {address.line1}, {address.city}, {address.state}{' '}
                          {address.pincode}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        <ChangePasswordSection />

        <RecentServicesSection />
      </div>
    </CustomerLayout>
  );
}
