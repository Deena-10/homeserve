import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { CustomerLayout } from '../components/CustomerLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  createAddress,
  deleteAddress,
  fetchMyAddresses,
  updateAddress,
} from '../lib/userApi';
import type { Address, AddressPayload } from '../types/user';

const addressSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Label is required')
    .max(50, 'Label must be at most 50 characters'),
  line1: z
    .string()
    .trim()
    .min(3, 'Address line 1 must be at least 3 characters')
    .max(200, 'Address line 1 must be at most 200 characters'),
  line2: z
    .string()
    .trim()
    .max(200, 'Address line 2 must be at most 200 characters'),
  city: z
    .string()
    .trim()
    .min(2, 'City must be at least 2 characters')
    .max(100, 'City must be at most 100 characters'),
  state: z
    .string()
    .trim()
    .min(2, 'State must be at least 2 characters')
    .max(100, 'State must be at most 100 characters'),
  pincode: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, 'Pincode must be exactly 6 digits'),
  isDefault: z.boolean(),
});

type AddressFormValues = z.infer<typeof addressSchema>;

const emptyFormValues: AddressFormValues = {
  label: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  pincode: '',
  isDefault: false,
};

function toPayload(values: AddressFormValues): AddressPayload {
  return {
    label: values.label,
    line1: values.line1,
    line2: values.line2 === '' ? null : values.line2,
    city: values.city,
    state: values.state,
    pincode: values.pincode,
    latitude: null,
    longitude: null,
    isDefault: values.isDefault,
  };
}

export function AddressesPage() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: addresses,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['my-addresses'],
    queryFn: fetchMyAddresses,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: emptyFormValues,
  });

  const invalidateAddresses = async () => {
    await queryClient.invalidateQueries({ queryKey: ['my-addresses'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: AddressFormValues) => {
      const payload = toPayload(values);
      if (editingAddress) {
        return updateAddress(editingAddress.id, payload);
      }
      return createAddress(payload);
    },
    onSuccess: async () => {
      setActionError(null);
      setFormOpen(false);
      setEditingAddress(null);
      reset(emptyFormValues);
      await invalidateAddresses();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Unable to save address'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAddress(id),
    onSuccess: async () => {
      setActionError(null);
      await invalidateAddresses();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Unable to delete address'));
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (address: Address) =>
      updateAddress(address.id, {
        label: address.label,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
        latitude: address.latitude,
        longitude: address.longitude,
        isDefault: true,
      }),
    onSuccess: async () => {
      setActionError(null);
      await invalidateAddresses();
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Unable to set default address'),
      );
    },
  });

  const openCreateForm = () => {
    setEditingAddress(null);
    setActionError(null);
    reset(emptyFormValues);
    setFormOpen(true);
  };

  const openEditForm = (address: Address) => {
    setEditingAddress(address);
    setActionError(null);
    reset({
      label: address.label,
      line1: address.line1,
      line2: address.line2 ?? '',
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      isDefault: address.isDefault,
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingAddress(null);
    setActionError(null);
    reset(emptyFormValues);
  };

  return (
    <CustomerLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">My Addresses</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your saved service locations.
            </p>
          </div>
          {!formOpen && (
            <button
              type="button"
              onClick={openCreateForm}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Add address
            </button>
          )}
        </div>

        {actionError && (
          <p
            role="alert"
            className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {actionError}
          </p>
        )}

        {formOpen && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              {editingAddress ? 'Edit Address' : 'New Address'}
            </h2>
            <form
              onSubmit={(e) => {
                void handleSubmit((values) => saveMutation.mutate(values))(e);
              }}
              className="mt-4 grid gap-4 sm:grid-cols-2"
              noValidate
            >
              <div className="sm:col-span-2">
                <label
                  htmlFor="addr-label"
                  className="block text-sm font-medium text-slate-700"
                >
                  Label
                </label>
                <input
                  id="addr-label"
                  type="text"
                  placeholder="Home"
                  {...register('label')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.label && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.label.message}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="addr-line1"
                  className="block text-sm font-medium text-slate-700"
                >
                  Address line 1
                </label>
                <input
                  id="addr-line1"
                  type="text"
                  {...register('line1')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.line1 && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.line1.message}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="addr-line2"
                  className="block text-sm font-medium text-slate-700"
                >
                  Address line 2 (optional)
                </label>
                <input
                  id="addr-line2"
                  type="text"
                  {...register('line2')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.line2 && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.line2.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="addr-city"
                  className="block text-sm font-medium text-slate-700"
                >
                  City
                </label>
                <input
                  id="addr-city"
                  type="text"
                  {...register('city')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.city && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.city.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="addr-state"
                  className="block text-sm font-medium text-slate-700"
                >
                  State
                </label>
                <input
                  id="addr-state"
                  type="text"
                  {...register('state')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.state && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.state.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="addr-pincode"
                  className="block text-sm font-medium text-slate-700"
                >
                  Pincode
                </label>
                <input
                  id="addr-pincode"
                  type="text"
                  inputMode="numeric"
                  placeholder="600001"
                  {...register('pincode')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.pincode && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.pincode.message}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 sm:pt-6">
                <input
                  id="addr-default"
                  type="checkbox"
                  {...register('isDefault')}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <label
                  htmlFor="addr-default"
                  className="text-sm text-slate-700"
                >
                  Set as default address
                </label>
              </div>

              <div className="flex items-center gap-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save address'}
                </button>
                <button
                  type="button"
                  onClick={closeForm}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        {isLoading && (
          <p className="text-sm text-slate-600">Loading addresses...</p>
        )}

        {isError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">Unable to load addresses.</p>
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

        {addresses && addresses.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">
              No saved addresses yet. Add your first service address.
            </p>
          </div>
        )}

        {addresses && addresses.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {addresses.map((address) => (
              <article
                key={address.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      {address.label}
                    </h2>
                    {address.isDefault && (
                      <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-medium text-white">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{address.line1}</p>
                  {address.line2 && (
                    <p className="text-sm text-slate-600">{address.line2}</p>
                  )}
                  <p className="mt-1 text-sm text-slate-600">
                    {address.city}, {address.state} - {address.pincode}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditForm(address)}
                    className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Edit
                  </button>
                  {!address.isDefault && (
                    <button
                      type="button"
                      disabled={setDefaultMutation.isPending}
                      onClick={() => setDefaultMutation.mutate(address)}
                      className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      Set default
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(address.id)}
                    className="rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
