import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ProviderLayout } from '../components/ProviderLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  createProviderProfile,
  deleteProviderDocument,
  downloadMyProviderDocument,
  fetchCatalogServiceOptions,
  fetchMyProviderProfile,
  resubmitProviderVerification,
  toggleProviderOnline,
  updateProviderAvailability,
  updateProviderProfile,
  updateProviderServices,
  uploadProviderDocument,
} from '../lib/providerApi';
import type {
  DocumentType,
  ProviderAvailabilitySlot,
  ProviderProfile,
  ProviderServiceInput,
} from '../types/provider';

const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(120, 'Display name must be at most 120 characters'),
  bio: z
    .string()
    .trim()
    .min(1, 'Bio is required')
    .max(1000, 'Bio must be at most 1000 characters'),
  experienceYears: z
    .string()
    .trim()
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= 0 && n <= 80;
    }, 'Experience years must be between 0 and 80'),
  city: z
    .string()
    .trim()
    .min(2, 'City must be at least 2 characters')
    .max(100, 'City must be at most 100 characters'),
  serviceRadiusKm: z
    .string()
    .trim()
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= 1 && n <= 200;
    }, 'Service radius must be between 1 and 200 km'),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

type AvailabilityDraft = Record<
  number,
  { enabled: boolean; startTime: string; endTime: string }
>;

const DAY_NAMES: Record<number, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

const DOC_TYPES: DocumentType[] = [
  'ID_PROOF',
  'ADDRESS_PROOF',
  'CERTIFICATE',
  'PHOTO',
];

const MAX_FILE_BYTES = 5 * 1024 * 1024;

function buildServicesMap(
  profile: ProviderProfile | null | undefined,
): Record<string, string> {
  const next: Record<string, string> = {};
  if (profile) {
    for (const s of profile.services) {
      next[s.serviceId] = s.customPrice == null ? '' : String(s.customPrice);
    }
  }
  return next;
}

function buildAvailabilityMap(
  profile: ProviderProfile | null | undefined,
): AvailabilityDraft {
  const next: AvailabilityDraft = {
    1: { enabled: false, startTime: '09:00', endTime: '18:00' },
    2: { enabled: false, startTime: '09:00', endTime: '18:00' },
    3: { enabled: false, startTime: '09:00', endTime: '18:00' },
    4: { enabled: false, startTime: '09:00', endTime: '18:00' },
    5: { enabled: false, startTime: '09:00', endTime: '18:00' },
    6: { enabled: false, startTime: '09:00', endTime: '17:00' },
    7: { enabled: false, startTime: '09:00', endTime: '17:00' },
  };
  if (profile) {
    for (const slot of profile.availability) {
      next[slot.dayOfWeek] = {
        enabled: true,
        startTime: slot.startTime.slice(0, 5),
        endTime: slot.endTime.slice(0, 5),
      };
    }
  }
  return next;
}

export function OnboardingPage() {
  const queryClient = useQueryClient();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [servicesDraft, setServicesDraft] = useState<Record<
    string,
    string
  > | null>(null);
  const [docType, setDocType] = useState<DocumentType>('ID_PROOF');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [availabilityDraft, setAvailabilityDraft] =
    useState<AvailabilityDraft | null>(null);

  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ['my-provider-profile'],
    queryFn: fetchMyProviderProfile,
    retry: false,
  });

  const { data: catalogServices } = useQuery({
    queryKey: ['catalog-service-options'],
    queryFn: fetchCatalogServiceOptions,
  });

  const selectedServices = servicesDraft ?? buildServicesMap(profile);
  const availabilityState = availabilityDraft ?? buildAvailabilityMap(profile);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: profile
      ? {
          displayName: profile.displayName,
          bio: profile.bio ?? '',
          experienceYears: String(profile.experienceYears),
          city: profile.city,
          serviceRadiusKm: String(profile.serviceRadiusKm),
        }
      : {
          displayName: '',
          bio: '',
          experienceYears: '0',
          city: '',
          serviceRadiusKm: '10',
        },
  });

  const invalidateProfile = async () => {
    await queryClient.invalidateQueries({ queryKey: ['my-provider-profile'] });
  };

  const saveProfileMutation = useMutation({
    mutationFn: (values: ProfileFormValues) => {
      const payload = {
        displayName: values.displayName,
        bio: values.bio === '' ? null : values.bio,
        experienceYears: Number(values.experienceYears),
        city: values.city,
        serviceRadiusKm: Number(values.serviceRadiusKm),
        latitude: profile?.latitude ?? null,
        longitude: profile?.longitude ?? null,
      };
      return profile
        ? updateProviderProfile(payload)
        : createProviderProfile(payload);
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setStatusMessage('Provider profile saved.');
      await invalidateProfile();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(
        extractApiErrorMessage(err, 'Unable to save provider profile'),
      );
    },
  });

  const saveServicesMutation = useMutation({
    mutationFn: (items: ProviderServiceInput[]) =>
      updateProviderServices(items),
    onSuccess: async () => {
      setErrorMessage(null);
      setServicesDraft(null);
      setStatusMessage('Offered services updated.');
      await invalidateProfile();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(extractApiErrorMessage(err, 'Unable to save services'));
    },
  });

  const uploadDocMutation = useMutation({
    mutationFn: ({ type, file }: { type: DocumentType; file: File }) =>
      uploadProviderDocument(type, file),
    onSuccess: async () => {
      setErrorMessage(null);
      setSelectedFile(null);
      setStatusMessage('Document uploaded.');
      await invalidateProfile();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(extractApiErrorMessage(err, 'Unable to upload document'));
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId: string) => deleteProviderDocument(docId),
    onSuccess: async () => {
      setErrorMessage(null);
      setStatusMessage('Document deleted.');
      await invalidateProfile();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(extractApiErrorMessage(err, 'Unable to delete document'));
    },
  });

  const resubmitMutation = useMutation({
    mutationFn: () => resubmitProviderVerification(),
    onSuccess: async () => {
      setErrorMessage(null);
      setStatusMessage('Profile resubmitted for admin review.');
      await invalidateProfile();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(
        extractApiErrorMessage(err, 'Unable to resubmit for review'),
      );
    },
  });

  const saveAvailabilityMutation = useMutation({
    mutationFn: (slots: ProviderAvailabilitySlot[]) =>
      updateProviderAvailability(slots),
    onSuccess: async () => {
      setErrorMessage(null);
      setAvailabilityDraft(null);
      setStatusMessage('Weekly availability saved.');
      await invalidateProfile();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(
        extractApiErrorMessage(err, 'Unable to save availability'),
      );
    },
  });

  const toggleOnlineMutation = useMutation({
    mutationFn: (online: boolean) => toggleProviderOnline(online),
    onSuccess: async (updated) => {
      setErrorMessage(null);
      setStatusMessage(
        updated.online ? 'You are now online.' : 'You are now offline.',
      );
      await invalidateProfile();
    },
    onError: (err) => {
      setStatusMessage(null);
      setErrorMessage(
        extractApiErrorMessage(err, 'Unable to change online status'),
      );
    },
  });

  const handleServiceToggle = (serviceId: string) => {
    const next = { ...selectedServices };
    if (serviceId in next) {
      delete next[serviceId];
    } else {
      next[serviceId] = '';
    }
    setServicesDraft(next);
  };

  const handleSaveServices = () => {
    const items: ProviderServiceInput[] = Object.entries(selectedServices).map(
      ([serviceId, priceText]) => ({
        serviceId,
        customPrice: priceText.trim() === '' ? null : Number(priceText),
      }),
    );
    saveServicesMutation.mutate(items);
  };

  const handleUploadDocument = () => {
    if (!selectedFile) {
      setErrorMessage('Select a PDF, JPEG, or PNG file first.');
      return;
    }
    if (selectedFile.size > MAX_FILE_BYTES) {
      setErrorMessage('File exceeds maximum allowed size of 5 MB.');
      return;
    }
    uploadDocMutation.mutate({ type: docType, file: selectedFile });
  };

  const handleSaveAvailability = () => {
    const slots: ProviderAvailabilitySlot[] = Object.entries(availabilityState)
      .filter(([, cfg]) => cfg.enabled)
      .map(([day, cfg]) => ({
        dayOfWeek: Number(day),
        startTime: `${cfg.startTime}:00`,
        endTime: `${cfg.endTime}:00`,
      }));
    saveAvailabilityMutation.mutate(slots);
  };

  const isOnboardingLocked =
    profile?.verificationStatus === 'APPROVED' ||
    profile?.verificationStatus === 'SUSPENDED';

  return (
    <ProviderLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Provider Onboarding
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Complete your profile, select offered services, upload ID proof,
              and set weekly availability.
            </p>
          </div>
          {profile && (
            <button
              type="button"
              disabled={
                toggleOnlineMutation.isPending ||
                profile.verificationStatus !== 'APPROVED'
              }
              onClick={() => toggleOnlineMutation.mutate(!profile.online)}
              className={
                profile.online
                  ? 'rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50'
                  : 'rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50'
              }
            >
              {profile.online ? 'Status: Online' : 'Status: Offline'}
            </button>
          )}
        </div>

        {profileLoading && (
          <p className="text-sm text-slate-600">Loading provider profile...</p>
        )}

        {profileError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">
              Unable to load provider profile.
            </p>
            <button
              type="button"
              onClick={() => {
                void refetchProfile();
              }}
              className="mt-2 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              Retry
            </button>
          </div>
        )}

        {!profileLoading &&
          !profileError &&
          (() => {
            const checklist = [
              {
                key: 'displayName',
                label: 'Display name saved',
                met: Boolean(profile?.displayName?.trim()),
              },
              {
                key: 'city',
                label: 'City saved',
                met: Boolean(profile?.city?.trim()),
              },
              {
                key: 'bio',
                label: 'Bio saved',
                met: Boolean(profile?.bio?.trim()),
              },
              {
                key: 'services',
                label: 'At least one offered service saved',
                met: (profile?.services.length ?? 0) > 0,
              },
              {
                key: 'idProof',
                label: 'At least one ID_PROOF document uploaded',
                met: Boolean(
                  profile?.documents.some((doc) => doc.docType === 'ID_PROOF'),
                ),
              },
            ];
            const isChecklistComplete = checklist.every((item) => item.met);
            const rejectionReason =
              profile?.latestRejectionRemarks ?? profile?.reviewRemarks;

            return (
              <section
                aria-label="Verification status"
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Verification Status:{' '}
                      <span>
                        {profile ? profile.verificationStatus : 'NOT_STARTED'}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {!profile &&
                        'Save your provider profile below to start verification.'}
                      {profile?.verificationStatus === 'PENDING' &&
                        'Waiting for review. Complete every checklist item below so an admin can approve your account.'}
                      {profile?.verificationStatus === 'APPROVED' &&
                        'Your account is approved and visible to customers. Profile and documents are locked; you can toggle Online when ready for bookings.'}
                      {profile?.verificationStatus === 'REJECTED' &&
                        `Verification rejected: ${rejectionReason ?? 'Update your profile or documents and request a new review.'}`}
                      {profile?.verificationStatus === 'SUSPENDED' &&
                        `Account suspended${profile.reviewRemarks ? `: ${profile.reviewRemarks}` : ''}. Contact support.`}
                    </p>
                  </div>

                  {profile?.verificationStatus === 'REJECTED' && (
                    <button
                      type="button"
                      disabled={
                        resubmitMutation.isPending || !isChecklistComplete
                      }
                      onClick={() => resubmitMutation.mutate()}
                      className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                    >
                      {resubmitMutation.isPending
                        ? 'Submitting...'
                        : 'Request review again'}
                    </button>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-200 pt-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    What you still need before an admin can approve you
                  </h2>
                  <ul
                    aria-label="Approval requirements checklist"
                    className="mt-2 space-y-1 text-xs"
                  >
                    {checklist.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center gap-2 text-slate-700"
                      >
                        {item.met ? (
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            className="h-4 w-4 text-emerald-700"
                            fill="currentColor"
                          >
                            <path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 1 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z" />
                          </svg>
                        ) : (
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 16 16"
                            className="h-4 w-4 text-red-600"
                            fill="currentColor"
                          >
                            <path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.22 3.22a.75.75 0 1 1-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 0 1-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" />
                          </svg>
                        )}
                        <span
                          className={
                            item.met
                              ? 'font-medium text-emerald-800'
                              : 'font-medium text-red-700'
                          }
                        >
                          {item.label} ({item.met ? 'Complete' : 'Missing'})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            );
          })()}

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

        <section
          id="business-profile"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-base font-semibold text-slate-900">
            1. Business Profile
          </h2>
          <form
            onSubmit={(e) => {
              void handleSubmit((values) => saveProfileMutation.mutate(values))(
                e,
              );
            }}
            className="mt-4 grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <div>
              <label
                htmlFor="prov-display-name"
                className="block text-sm font-medium text-slate-700"
              >
                Display name
              </label>
              <input
                id="prov-display-name"
                type="text"
                {...register('displayName')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.displayName && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.displayName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prov-city"
                className="block text-sm font-medium text-slate-700"
              >
                City
              </label>
              <input
                id="prov-city"
                type="text"
                {...register('city')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.city && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.city.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="prov-bio"
                className="block text-sm font-medium text-slate-700"
              >
                Bio
              </label>
              <textarea
                id="prov-bio"
                rows={3}
                {...register('bio')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.bio && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.bio.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prov-exp"
                className="block text-sm font-medium text-slate-700"
              >
                Experience years
              </label>
              <input
                id="prov-exp"
                type="number"
                {...register('experienceYears')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.experienceYears && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.experienceYears.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prov-radius"
                className="block text-sm font-medium text-slate-700"
              >
                Service radius (km)
              </label>
              <input
                id="prov-radius"
                type="number"
                {...register('serviceRadiusKm')}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.serviceRadiusKm && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.serviceRadiusKm.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={saveProfileMutation.isPending || isOnboardingLocked}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {saveProfileMutation.isPending ? 'Saving...' : 'Save profile'}
              </button>
            </div>
          </form>
        </section>

        {profile && (
          <>
            <section
              id="offered-services"
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-base font-semibold text-slate-900">
                2. Offered Services
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Select the services you perform and optionally enter a custom
                price in INR.
              </p>
              <div className="mt-4 space-y-2">
                {catalogServices?.map((svc) => {
                  const checked = svc.id in selectedServices;
                  return (
                    <div
                      key={svc.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2"
                    >
                      <label className="flex items-center gap-2 text-sm text-slate-800">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleServiceToggle(svc.id)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <span>
                          {svc.name} ({svc.categoryName})
                        </span>
                      </label>
                      {checked && (
                        <input
                          type="number"
                          step="0.01"
                          placeholder={`Base INR ${svc.basePrice}`}
                          value={selectedServices[svc.id] ?? ''}
                          onChange={(e) =>
                            setServicesDraft({
                              ...selectedServices,
                              [svc.id]: e.target.value,
                            })
                          }
                          className="w-40 rounded-md border border-slate-300 px-2 py-1 text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={saveServicesMutation.isPending || isOnboardingLocked}
                onClick={handleSaveServices}
                className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {saveServicesMutation.isPending
                  ? 'Saving...'
                  : 'Save offered services'}
              </button>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                3. Verification Documents
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Upload PDF, JPEG, or PNG files up to 5 MB. At least one ID_PROOF
                is required for approval.
              </p>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <div>
                  <label
                    htmlFor="prov-doc-type"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Document type
                  </label>
                  <select
                    id="prov-doc-type"
                    aria-label="Document type"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as DocumentType)}
                    className="mt-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {DOC_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type === 'ID_PROOF'
                          ? 'ID_PROOF (Required for approval)'
                          : type}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  aria-label="Document file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="text-sm text-slate-700"
                />

                <button
                  type="button"
                  disabled={uploadDocMutation.isPending || isOnboardingLocked}
                  onClick={handleUploadDocument}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {uploadDocMutation.isPending
                    ? 'Uploading...'
                    : 'Upload document'}
                </button>
              </div>

              {profile.documents.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No documents uploaded yet.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {profile.documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800">
                          {doc.docType}
                        </span>
                        <span className="text-slate-800">
                          {doc.originalName} ({Math.ceil(doc.sizeBytes / 1024)}{' '}
                          KB)
                        </span>
                        <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {doc.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void downloadMyProviderDocument(
                              doc.id,
                              doc.originalName,
                            );
                          }}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Download
                        </button>
                        {(profile.verificationStatus === 'PENDING' ||
                          profile.verificationStatus === 'REJECTED') && (
                          <button
                            type="button"
                            disabled={deleteDocMutation.isPending}
                            onClick={() => deleteDocMutation.mutate(doc.id)}
                            className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">
                4. Weekly Availability
              </h2>
              <div className="mt-4 space-y-2">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  const cfg = availabilityState[day];
                  return (
                    <div
                      key={day}
                      className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                      <label className="flex w-32 items-center gap-2 font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={cfg.enabled}
                          onChange={(e) =>
                            setAvailabilityDraft({
                              ...availabilityState,
                              [day]: {
                                ...availabilityState[day],
                                enabled: e.target.checked,
                              },
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        {DAY_NAMES[day]}
                      </label>
                      <input
                        type="time"
                        disabled={!cfg.enabled}
                        value={cfg.startTime}
                        onChange={(e) =>
                          setAvailabilityDraft({
                            ...availabilityState,
                            [day]: {
                              ...availabilityState[day],
                              startTime: e.target.value,
                            },
                          })
                        }
                        className="rounded-md border border-slate-300 px-2 py-1 text-xs disabled:opacity-50"
                      />
                      <span className="text-xs text-slate-500">to</span>
                      <input
                        type="time"
                        disabled={!cfg.enabled}
                        value={cfg.endTime}
                        onChange={(e) =>
                          setAvailabilityDraft({
                            ...availabilityState,
                            [day]: {
                              ...availabilityState[day],
                              endTime: e.target.value,
                            },
                          })
                        }
                        className="rounded-md border border-slate-300 px-2 py-1 text-xs disabled:opacity-50"
                      />
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={
                  saveAvailabilityMutation.isPending || isOnboardingLocked
                }
                onClick={handleSaveAvailability}
                className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {saveAvailabilityMutation.isPending
                  ? 'Saving...'
                  : 'Save availability'}
              </button>
            </section>
          </>
        )}
      </div>
    </ProviderLayout>
  );
}
