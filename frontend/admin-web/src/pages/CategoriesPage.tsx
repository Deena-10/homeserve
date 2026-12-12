import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AdminLayout } from '../components/AdminLayout';
import { extractApiErrorMessage } from '../lib/authApi';
import {
  createCategory,
  deactivateCategory,
  fetchAdminCategories,
  updateCategory,
} from '../lib/catalogApi';
import type { Category, CategoryPayload } from '../types/catalog';

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Category name must be at least 2 characters')
    .max(100, 'Category name must be at most 100 characters'),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be at most 500 characters'),
  iconUrl: z
    .string()
    .trim()
    .max(500, 'Icon URL must be at most 500 characters'),
  active: z.boolean(),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

const emptyValues: CategoryFormValues = {
  name: '',
  description: '',
  iconUrl: '',
  active: true,
};

function toPayload(values: CategoryFormValues): CategoryPayload {
  return {
    name: values.name,
    description: values.description === '' ? null : values.description,
    iconUrl: values.iconUrl === '' ? null : values.iconUrl,
    active: values.active,
  };
}

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: categories,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: fetchAdminCategories,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: emptyValues,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: CategoryFormValues) => {
      const payload = toPayload(values);
      if (editing) {
        return updateCategory(editing.id, payload);
      }
      return createCategory(payload);
    },
    onSuccess: async () => {
      setActionError(null);
      setFormOpen(false);
      setEditing(null);
      reset(emptyValues);
      await invalidate();
    },
    onError: (err) => {
      setActionError(extractApiErrorMessage(err, 'Unable to save category'));
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deactivateCategory(id),
    onSuccess: async () => {
      setActionError(null);
      await invalidate();
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Unable to deactivate category'),
      );
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (cat: Category) =>
      updateCategory(cat.id, {
        name: cat.name,
        description: cat.description,
        iconUrl: cat.iconUrl,
        active: true,
      }),
    onSuccess: async () => {
      setActionError(null);
      await invalidate();
    },
    onError: (err) => {
      setActionError(
        extractApiErrorMessage(err, 'Unable to activate category'),
      );
    },
  });

  const openCreate = () => {
    setEditing(null);
    setActionError(null);
    reset(emptyValues);
    setFormOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setActionError(null);
    reset({
      name: category.name,
      description: category.description ?? '',
      iconUrl: category.iconUrl ?? '',
      active: category.active,
    });
    setFormOpen(true);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Manage Categories
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, edit, and toggle visibility of service categories.
            </p>
          </div>
          {!formOpen && (
            <button
              type="button"
              onClick={openCreate}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Add category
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
              {editing ? 'Edit Category' : 'New Category'}
            </h2>
            <form
              onSubmit={(e) => {
                void handleSubmit((values) => saveMutation.mutate(values))(e);
              }}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="cat-name"
                  className="block text-sm font-medium text-slate-700"
                >
                  Category name
                </label>
                <input
                  id="cat-name"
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
                  htmlFor="cat-description"
                  className="block text-sm font-medium text-slate-700"
                >
                  Description (optional)
                </label>
                <textarea
                  id="cat-description"
                  rows={2}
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
                  htmlFor="cat-icon-url"
                  className="block text-sm font-medium text-slate-700"
                >
                  Icon URL (optional)
                </label>
                <input
                  id="cat-icon-url"
                  type="url"
                  {...register('iconUrl')}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="cat-active"
                  type="checkbox"
                  {...register('active')}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <label htmlFor="cat-active" className="text-sm text-slate-700">
                  Active (visible to customers)
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save category'}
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

        {isLoading && (
          <p className="text-sm text-slate-600">Loading categories...</p>
        )}

        {isError && (
          <div className="rounded-md border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-700">Unable to load categories.</p>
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

        {categories && categories.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm text-slate-600">No categories found.</p>
          </div>
        )}

        {categories && categories.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Slug</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {categories.map((category) => (
                  <tr key={category.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {category.name}
                      </p>
                      {category.description && (
                        <p className="text-xs text-slate-500">
                          {category.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {category.slug}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          category.active
                            ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800'
                            : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700'
                        }
                      >
                        {category.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(category)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        {category.active ? (
                          <button
                            type="button"
                            disabled={deactivateMutation.isPending}
                            onClick={() =>
                              deactivateMutation.mutate(category.id)
                            }
                            className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={reactivateMutation.isPending}
                            onClick={() => reactivateMutation.mutate(category)}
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
