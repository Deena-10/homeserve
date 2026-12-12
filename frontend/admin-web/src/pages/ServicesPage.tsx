import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AdminLayout } from '../components/AdminLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  createService,
  deactivateService,
  fetchAdminCategories,
  fetchAdminServices,
  updateService,
} from '../lib/catalogApi';
import type {
  PricingType,
  ServiceItem,
  ServicePayload,
} from '../types/catalog';

const pricingTypes: PricingType[] = ['FIXED', 'HOURLY', 'PER_SQFT', 'QUOTE'];

const serviceSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  name: z
    .string()
    .trim()
    .min(2, 'Service name must be at least 2 characters')
    .max(150, 'Service name must be at most 150 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must be at most 1000 characters'),
  pricingType: z.enum(['FIXED', 'HOURLY', 'PER_SQFT', 'QUOTE']),
  basePrice: z
    .string()
    .trim()
    .min(1, 'Base price is required')
    .refine((value) => {
      const num = Number(value);
      return Number.isFinite(num) && num >= 0;
    }, 'Base price must be non-negative'),
  unit: z.string().trim().max(50, 'Unit must be at most 50 characters'),
  durationMinutes: z
    .string()
    .trim()
    .refine((value) => {
      if (value === '') {
        return true;
      }
      const num = Number(value);
      return Number.isInteger(num) && num > 0;
    }, 'Duration must be a positive whole number'),
  active: z.boolean(),
});

type ServiceFormValues = z.infer<typeof serviceSchema>;

const emptyValues: ServiceFormValues = {
  categoryId: '',
  name: '',
  description: '',
  pricingType: 'FIXED',
  basePrice: '0',
  unit: '',
  durationMinutes: '',
  active: true,
};

function toPayload(values: ServiceFormValues): ServicePayload {
  return {
    categoryId: values.categoryId,
    name: values.name,
    description: values.description === '' ? null : values.description,
    pricingType: values.pricingType,
    basePrice: Number(values.basePrice),
    unit: values.unit === '' ? null : values.unit,
    durationMinutes:
      values.durationMinutes === '' ? null : Number(values.durationMinutes),
    active: values.active,
  };
}

export function ServicesPage() {
  const queryClient = useQueryClient();
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [filterActive, setFilterActive] = useState<'all' | 'true' | 'false'>(
    'all',
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: fetchAdminCategories,
  });

  const activeFilterValue =
    filterActive === 'all' ? undefined : filterActive === 'true';

  const {
    data: servicesPage,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['admin-services', filterCategoryId, filterQuery, filterActive],
    queryFn: () =>
      fetchAdminServices({
        categoryId: filterCategoryId || undefined,
        q: filterQuery || undefined,
        active: activeFilterValue,
        page: 0,
        size: 50,
      }),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: emptyValues,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-services'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: ServiceFormValues) => {
      const payload = toPayload(values);
      if (editing) {
        return updateService(editing.id, payload);
      }
      return createService(payload);
    },
    onSuccess: async () => {
      setActionError(null);
      setFormOpen(false);
      setEditing(null);
      reset(emptyValues);
      await invalidate();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Unable to save service'));
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deactivateService(id),
    onSuccess: async () => {
      setActionError(null);
      await invalidate();
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Unable to deactivate service'),
      );
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (service: ServiceItem) =>
      updateService(service.id, {
        categoryId: service.categoryId,
        name: service.name,
        description: service.description,
        pricingType: service.pricingType,
        basePrice: service.basePrice,
        unit: service.unit,
        durationMinutes: service.durationMinutes,
        active: true,
      }),
    onSuccess: async () => {
      setActionError(null);
      await invalidate();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Unable to activate service'));
    },
  });

  const openCreate = () => {
    setEditing(null);
    setActionError(null);
    reset({
      ...emptyValues,
      categoryId: categories?.[0]?.id ?? '',
    });
    setFormOpen(true);
  };

  const openEdit = (service: ServiceItem) => {
    setEditing(service);
    setActionError(null);
    reset({
      categoryId: service.categoryId,
      name: service.name,
      description: service.description ?? '',
      pricingType: service.pricingType,
      basePrice: String(service.basePrice),
      unit: service.unit ?? '',
      durationMinutes:
        service.durationMinutes == null ? '' : String(service.durationMinutes),
      active: service.active,
    });
    setFormOpen(true);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Manage Services
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, update, and activate or deactivate catalog services.
            </p>
          </div>
          {!formOpen && (
            <button
              type="button"
              onClick={openCreate}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Add service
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
              {editing ? 'Edit Service' : 'New Service'}
            </h2>
            <form
              onSubmit={(e) => {
                void handleSubmit((values) => saveMutation.mutate(values))(e);
              }}
              className="mt-4 grid gap-4 sm:grid-cols-2"
              noValidate
            >
              <div>
                <label
                  htmlFor="svc-category"
                  className="block text-sm font-medium text-slate-700"
                >
                  Category
                </label>
                <select
                  id="svc-category"
                  {...register('categoryId')}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Select category</option>
                  {categories?.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {errors.categoryId && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.categoryId.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="svc-name"
                  className="block text-sm font-medium text-slate-700"
                >
                  Service name
                </label>
                <input
                  id="svc-name"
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

              <div className="sm:col-span-2">
                <label
                  htmlFor="svc-description"
                  className="block text-sm font-medium text-slate-700"
                >
                  Description (optional)
                </label>
                <textarea
                  id="svc-description"
                  rows={2}
                  {...register('description')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="svc-pricing-type"
                  className="block text-sm font-medium text-slate-700"
                >
                  Pricing type
                </label>
                <select
                  id="svc-pricing-type"
                  {...register('pricingType')}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  {pricingTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="svc-base-price"
                  className="block text-sm font-medium text-slate-700"
                >
                  Base price (INR)
                </label>
                <input
                  id="svc-base-price"
                  type="number"
                  step="0.01"
                  {...register('basePrice')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.basePrice && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.basePrice.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="svc-unit"
                  className="block text-sm font-medium text-slate-700"
                >
                  Unit (optional)
                </label>
                <input
                  id="svc-unit"
                  type="text"
                  placeholder="per visit"
                  {...register('unit')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="svc-duration"
                  className="block text-sm font-medium text-slate-700"
                >
                  Duration minutes (optional)
                </label>
                <input
                  id="svc-duration"
                  type="number"
                  {...register('durationMinutes')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {errors.durationMinutes && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.durationMinutes.message}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  id="svc-active"
                  type="checkbox"
                  {...register('active')}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <label htmlFor="svc-active" className="text-sm text-slate-700">
                  Active (visible to customers)
                </label>
              </div>

              <div className="flex items-center gap-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save service'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditing(null);
                    reset(emptyValues);
                  }}
                  className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
          <select
            aria-label="Filter by category"
            value={filterCategoryId}
            onChange={(e) => setFilterCategoryId(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All categories</option>
            {categories?.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={filterActive}
            onChange={(e) =>
              setFilterActive(e.target.value as 'all' | 'true' | 'false')
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="true">Active only</option>
            <option value="false">Inactive only</option>
          </select>

          <input
            type="search"
            aria-label="Search services"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Search by service name..."
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </section>

        {isLoading && (
          <p className="text-sm text-slate-600">Loading services...</p>
        )}

        {isError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">Unable to load services.</p>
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

        {servicesPage && servicesPage.content.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">No services found.</p>
          </div>
        )}

        {servicesPage && servicesPage.content.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Service</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Pricing</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {servicesPage.content.map((service) => (
                  <tr key={service.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {service.name}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {service.categoryName}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {service.pricingType} - INR{' '}
                      {Number(service.basePrice).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          service.active
                            ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800'
                            : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700'
                        }
                      >
                        {service.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(service)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        {service.active ? (
                          <button
                            type="button"
                            disabled={deactivateMutation.isPending}
                            onClick={() =>
                              deactivateMutation.mutate(service.id)
                            }
                            className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={reactivateMutation.isPending}
                            onClick={() => reactivateMutation.mutate(service)}
                            className="rounded-md border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
