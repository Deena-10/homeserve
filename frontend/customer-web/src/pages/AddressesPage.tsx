import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { AccountSettingsShell } from '../components/AccountSettingsShell';
import { CustomerLayout } from '../components/CustomerLayout';
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Checkbox } from '../components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { EmptyState } from '../components/ui/empty-state';
import { ErrorState } from '../components/ui/error-state';
import { FormField } from '../components/ui/form-field';
import { Input } from '../components/ui/input';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from '../components/ui/toast';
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
  const [addressToDelete, setAddressToDelete] = useState<Address | null>(null);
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
    control,
    setValue,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: emptyFormValues,
  });

  const isDefaultChecked = useWatch({ control, name: 'isDefault' });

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
      const wasEditing = Boolean(editingAddress);
      setActionError(null);
      setFormOpen(false);
      setEditingAddress(null);
      reset(emptyFormValues);
      await invalidateAddresses();
      toast.success(wasEditing ? 'Address updated.' : 'Address added.');
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(err, 'Unable to save address');
      setActionError(msg);
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAddress(id),
    onSuccess: async () => {
      setActionError(null);
      setAddressToDelete(null);
      await invalidateAddresses();
      toast.success('Address deleted.');
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(err, 'Unable to delete address');
      setActionError(msg);
      setAddressToDelete(null);
      toast.error(msg);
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
      toast.success('Default address updated.');
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(err, 'Unable to set default address');
      setActionError(msg);
      toast.error(msg);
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
      <AccountSettingsShell
        activeSection="addresses"
        title="My Addresses"
        description="Manage your saved service locations for quick checkout."
        actions={
          <Button type="button" size="sm" onClick={openCreateForm}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add address
          </Button>
        }
      >
        {actionError && (
          <Alert variant="danger">
            <AlertTitle>Address action failed</AlertTitle>
            <AlertDescription>{actionError}</AlertDescription>
          </Alert>
        )}

        {isLoading && (
          <div
            className="grid gap-4 sm:grid-cols-2"
            aria-label="Loading addresses"
          >
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
        )}

        {isError && (
          <ErrorState
            title="Unable to load addresses"
            message="Your saved locations could not be loaded right now."
            onRetry={() => {
              void refetch();
            }}
          />
        )}

        {addresses && addresses.length === 0 && (
          <EmptyState
            icon={<MapPin aria-hidden="true" className="h-6 w-6" />}
            title="No saved addresses yet"
            description="No saved addresses yet. Add your first service address."
            action={
              <Button type="button" size="sm" onClick={openCreateForm}>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Add address
              </Button>
            }
          />
        )}

        {addresses && addresses.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {addresses.map((address) => (
              <Card
                key={address.id}
                className="flex flex-col justify-between transition-shadow duration-200 hover:shadow-md"
              >
                <CardContent className="flex h-full flex-col justify-between p-5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-foreground">
                        {address.label}
                      </h2>
                      {address.isDefault && (
                        <Badge variant="success">Default</Badge>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-foreground">
                      {address.line1}
                    </p>
                    {address.line2 && (
                      <p className="text-sm text-muted-foreground">
                        {address.line2}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-muted-foreground">
                      {address.city}, {address.state} - {address.pincode}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditForm(address)}
                    >
                      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    {!address.isDefault && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={setDefaultMutation.isPending}
                        onClick={() => setDefaultMutation.mutate(address)}
                      >
                        <Star aria-hidden="true" className="h-3.5 w-3.5" />
                        Set default
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => setAddressToDelete(address)}
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </AccountSettingsShell>

      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeForm();
          }
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAddress ? 'Edit Address' : 'New Address'}
            </DialogTitle>
            <DialogDescription>
              Provide your street details and 6-digit pincode for service
              visits.
            </DialogDescription>
          </DialogHeader>

          <form
            id="address-dialog-form"
            onSubmit={(e) => {
              void handleSubmit((values) => saveMutation.mutate(values))(e);
            }}
            className="grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <FormField
              label="Label"
              htmlFor="addr-label"
              error={errors.label?.message}
              className="sm:col-span-2"
              required
            >
              <Input
                id="addr-label"
                type="text"
                placeholder="Home"
                aria-invalid={Boolean(errors.label)}
                {...register('label')}
              />
            </FormField>

            <FormField
              label="Address line 1"
              htmlFor="addr-line1"
              error={errors.line1?.message}
              className="sm:col-span-2"
              required
            >
              <Input
                id="addr-line1"
                type="text"
                placeholder="12 MG Road"
                aria-invalid={Boolean(errors.line1)}
                {...register('line1')}
              />
            </FormField>

            <FormField
              label="Address line 2 (optional)"
              htmlFor="addr-line2"
              error={errors.line2?.message}
              className="sm:col-span-2"
            >
              <Input
                id="addr-line2"
                type="text"
                placeholder="Apartment, floor, or landmark"
                aria-invalid={Boolean(errors.line2)}
                {...register('line2')}
              />
            </FormField>

            <FormField
              label="City"
              htmlFor="addr-city"
              error={errors.city?.message}
              required
            >
              <Input
                id="addr-city"
                type="text"
                placeholder="Coimbatore"
                aria-invalid={Boolean(errors.city)}
                {...register('city')}
              />
            </FormField>

            <FormField
              label="State"
              htmlFor="addr-state"
              error={errors.state?.message}
              required
            >
              <Input
                id="addr-state"
                type="text"
                placeholder="Tamil Nadu"
                aria-invalid={Boolean(errors.state)}
                {...register('state')}
              />
            </FormField>

            <FormField
              label="Pincode"
              htmlFor="addr-pincode"
              error={errors.pincode?.message}
              required
            >
              <Input
                id="addr-pincode"
                type="text"
                inputMode="numeric"
                placeholder="600001"
                aria-invalid={Boolean(errors.pincode)}
                {...register('pincode')}
              />
            </FormField>

            <div className="flex items-center gap-2.5 sm:pt-7">
              <Checkbox
                id="addr-default"
                checked={isDefaultChecked}
                onCheckedChange={(checked) =>
                  setValue('isDefault', checked === true)
                }
              />
              <label
                htmlFor="addr-default"
                className="text-sm font-medium text-foreground"
              >
                Set as default address
              </label>
            </div>

            {actionError && (
              <Alert variant="danger" className="sm:col-span-2">
                <AlertTitle>Unable to save address</AlertTitle>
                <AlertDescription>{actionError}</AlertDescription>
              </Alert>
            )}

            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={closeForm}>
                Cancel
              </Button>
              <Button type="submit" loading={saveMutation.isPending}>
                Save address
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(addressToDelete)}
        onOpenChange={(open) => {
          if (!open) {
            setAddressToDelete(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete saved address</DialogTitle>
            <DialogDescription>
              Remove{' '}
              <span className="font-semibold text-foreground">
                {addressToDelete?.label ?? 'this address'}
              </span>{' '}
              from your saved addresses?
            </DialogDescription>
          </DialogHeader>
          {addressToDelete && (
            <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              {addressToDelete.line1}, {addressToDelete.city} -{' '}
              {addressToDelete.pincode}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddressToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => {
                if (addressToDelete) {
                  deleteMutation.mutate(addressToDelete.id);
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
