import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, MapPin } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import { z } from 'zod';
import { AccountSettingsShell } from '../components/AccountSettingsShell';
import { ChangePasswordSection } from '../components/ChangePasswordSection';
import { CustomerLayout } from '../components/CustomerLayout';
import { RecentServicesSection } from '../components/RecentServicesSection';
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert';
import { Avatar } from '../components/ui/avatar';
import { Badge } from '../components/ui/badge';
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
import { Skeleton } from '../components/ui/skeleton';
import { toast } from '../components/ui/toast';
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
  const location = useLocation();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeSection =
    location.hash === '#security' ? 'security' : ('profile' as const);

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
      toast.success('Profile saved.');
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(err, 'Failed to update profile');
      setStatusMessage(null);
      setErrorMessage(msg);
      toast.error(msg);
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
      <AccountSettingsShell
        activeSection={activeSection}
        title="My Profile"
        description="Keep your contact details, saved addresses, and password up to date."
      >
        <Card>
          <CardHeader>
            {profile && (
              <div className="mb-2 flex items-center gap-3">
                <Avatar
                  name={profile.name}
                  src={profile.photoUrl ?? undefined}
                  size="lg"
                />
                <div>
                  <CardTitle className="text-lg">{profile.name}</CardTitle>
                  <CardDescription>{profile.email}</CardDescription>
                </div>
              </div>
            )}
            {!profile && (
              <>
                <CardTitle className="text-lg">Contact Details</CardTitle>
                <CardDescription>
                  Update the name and phone number shared with your assigned
                  provider.
                </CardDescription>
              </>
            )}
          </CardHeader>
          <CardContent>
            {isLoading && (
              <div className="space-y-4" aria-label="Loading profile">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            )}

            {isError && (
              <ErrorState
                title="Unable to load profile"
                message="Your profile details could not be loaded right now."
                onRetry={() => {
                  void refetch();
                }}
              />
            )}

            {profile && (
              <form
                onSubmit={(e) => {
                  void handleSubmit(onSubmit)(e);
                }}
                className="space-y-4"
                noValidate
              >
                <FormField label="Email" htmlFor="profile-email">
                  <Input
                    id="profile-email"
                    type="email"
                    value={profile.email}
                    disabled
                  />
                </FormField>

                <FormField
                  label="Full name"
                  htmlFor="profile-name"
                  error={errors.name?.message}
                  required
                >
                  <Input
                    id="profile-name"
                    type="text"
                    aria-invalid={Boolean(errors.name)}
                    {...register('name')}
                  />
                </FormField>

                <FormField
                  label="Phone number"
                  htmlFor="profile-phone"
                  hint="10-digit Indian mobile number (e.g. 9876543210)"
                  error={errors.phone?.message}
                >
                  <Input
                    id="profile-phone"
                    type="tel"
                    placeholder="9876543210"
                    aria-invalid={Boolean(errors.phone)}
                    {...register('phone')}
                  />
                </FormField>

                <FormField
                  label="Photo URL"
                  htmlFor="profile-photo-url"
                  error={errors.photoUrl?.message}
                >
                  <Input
                    id="profile-photo-url"
                    type="url"
                    placeholder="https://example.com/photo.jpg"
                    aria-invalid={Boolean(errors.photoUrl)}
                    {...register('photoUrl')}
                  />
                </FormField>

                {statusMessage && (
                  <Alert variant="success">
                    <AlertTitle>Profile updated</AlertTitle>
                    <AlertDescription>{statusMessage}</AlertDescription>
                  </Alert>
                )}

                {errorMessage && (
                  <Alert variant="danger">
                    <AlertTitle>Unable to save profile</AlertTitle>
                    <AlertDescription>{errorMessage}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" loading={mutation.isPending}>
                  Save profile
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-lg">Saved Addresses</CardTitle>
              <CardDescription>
                Summary of addresses on your account.
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/addresses">
                Manage addresses
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {addressesLoading && (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
              </div>
            )}

            {addressesError && (
              <Alert variant="danger">
                <AlertTitle>Could not load saved addresses</AlertTitle>
                <AlertDescription>
                  Open Manage addresses to view or update your locations.
                </AlertDescription>
              </Alert>
            )}

            {!addressesLoading && !addressesError && (
              <>
                <p className="mb-3 text-xs font-medium text-muted-foreground">
                  {addresses && addresses.length > 0
                    ? `${addresses.length} saved ${addresses.length === 1 ? 'address' : 'addresses'}`
                    : 'No addresses saved yet.'}
                </p>

                {addresses && addresses.length === 0 && (
                  <EmptyState
                    icon={<MapPin aria-hidden="true" className="h-5 w-5" />}
                    title="No saved addresses"
                    description="Add a home or workplace address for faster booking."
                    action={
                      <Button asChild size="sm">
                        <Link to="/addresses">Add address</Link>
                      </Button>
                    }
                  />
                )}

                {addresses && addresses.length > 0 && (
                  <ul className="space-y-2">
                    {addresses.map((address) => (
                      <li
                        key={address.id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-foreground">
                              {address.label}
                            </span>
                            {address.isDefault && (
                              <Badge variant="success">Default</Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-muted-foreground">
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
          </CardContent>
        </Card>

        <ChangePasswordSection />

        <RecentServicesSection />
      </AccountSettingsShell>
    </CustomerLayout>
  );
}
