import { computed } from 'vue'
import { CheckCircle2, FolderTree, Pencil, Plus, PowerOff, Trash2 } from '@lucide/vue'
import { z } from 'zod'
import { formGrid, numberInput, selectField, textarea, textInput, toggle } from '@/components/form'
import { defineResource, useResourceSelect } from '@/components/resource'
import {
  actionsColumn,
  dateTimeColumn,
  indexColumn,
  selectionColumn,
  textColumn,
  textInputColumn,
  toggleColumn,
} from '@/components/table'
import { i18n } from '@/locales'

export interface CategoryItem {
  id: string
  name: string
  slug: string
  parentId: string | null
  parentName: string | null
  description: string | null
  sortOrder: number
  isActive: boolean
  productCount: number
  createdAt: string
  updatedAt: string
}

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.categoryNameRequired') })
    .max(60, { error: () => i18n.global.t('validation.maxChars60') }),
  slug: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.slugRequired') })
    .regex(/^[a-z0-9-]+$/, { error: () => i18n.global.t('validation.slugFormat') }),
  parentId: z.string().nullable(),
  description: z.string().max(240, { error: () => i18n.global.t('validation.maxChars240') }),
  sortOrder: z
    .number()
    .int()
    .min(0, { error: () => i18n.global.t('validation.sortNonNegative') })
    .max(9999),
  isActive: z.boolean(),
})

export type CategoryFormValues = z.infer<typeof categoryFormSchema>

export interface CategoryPayload {
  name: string
  slug: string
  parentId: string | null
  description: string | null
  sortOrder: number
  isActive: boolean
}

const NO_PARENT_VALUE = '__none__'

function toCategoryPayload(values: CategoryFormValues): CategoryPayload {
  return {
    name: values.name.trim(),
    slug: values.slug.trim(),
    parentId: !values.parentId || values.parentId === NO_PARENT_VALUE ? null : values.parentId,
    description: values.description.trim() || null,
    sortOrder: Number(values.sortOrder),
    isActive: values.isActive,
  }
}

export const categoriesResource = defineResource<
  CategoryItem,
  CategoryItem,
  CategoryPayload,
  Partial<CategoryPayload>,
  CategoryFormValues,
  { parentOptions: ReturnType<typeof useResourceSelect<CategoryItem>> }
>({
  name: 'categories',
  invalidateKeys: [['products'], ['overview']],
  meta: {
    groupKey: 'catalog',
    group: () => i18n.global.t('nav.catalog'),
    groupOrder: 10,
    order: 10,
    icon: FolderTree,
    label: () => i18n.global.t('nav.categories'),
    title: () => i18n.global.t('categories.title'),
    description: () => i18n.global.t('categories.description'),
    searchPlaceholder: () => i18n.global.t('categories.searchPlaceholder'),
    createLabel: () => i18n.global.t('categories.createBtn'),
  },
  messages: {
    created: () => i18n.global.t('categories.messages.created'),
    updated: () => i18n.global.t('categories.messages.updated'),
    deleted: () => i18n.global.t('categories.messages.deleted'),
  },
  deleteConfirm: {
    title: () => i18n.global.t('categories.deleteTitle'),
    description: (item) => i18n.global.t('categories.deleteDesc', { name: item.name }),
  },
  setup() {
    return {
      parentOptions: useResourceSelect<CategoryItem>({ resource: 'categories' }),
    }
  },
  table: {
    initialSort: [{ id: 'sortOrder', desc: false }],
    defaultColumnOrder: [
      'name',
      'parentName',
      'productCount',
      'sortOrder',
      'isActive',
      'updatedAt',
    ],
    filtersLayout: 'above-content-collapsible',
    columns: ({ t, helpers }) => [
      selectionColumn<CategoryItem>(
        () => t('table.selectAll'),
        () => t('table.selectRow'),
      ),
      indexColumn<CategoryItem>(),
      textColumn<CategoryItem, string>({
        accessorKey: 'name',
        header: () => t('categories.columns.name'),
        sortable: true,
        minSize: 180,
        copyable: { format: (row) => row.slug, mode: 'hover' },
        description: (row) => row.slug,
      }),
      textColumn<CategoryItem, string | null>({
        accessorKey: 'parentName',
        header: () => t('categories.columns.parentName'),
        badge: { variant: 'outline' },
        placeholder: t('categories.rootLevel'),
      }),
      textColumn<CategoryItem, number>({
        accessorKey: 'productCount',
        header: () => t('categories.columns.productCount'),
        sortable: true,
        numeric: true,
        align: 'end',
        format: (val) => t('categories.productUnit', { count: Number(val ?? 0) }),
        summarizers: [
          {
            id: 'totalProducts',
            type: 'sum',
            accessor: (row) => row.productCount,
          },
        ],
      }),
      textInputColumn<CategoryItem, number>({
        accessorKey: 'sortOrder',
        header: () => t('categories.columns.sortOrder'),
        sortable: true,
        type: 'number',
        min: 0,
        max: 9999,
        disabled: (row) => !helpers.can('edit', row),
        validate: (val) => (/^\d+$/.test(val) ? null : t('table.editable.mustBeNonNegativeInt')),
        onUpdate: async (item, next) => {
          await helpers.optimisticPatch({
            id: item.id,
            data: { sortOrder: Number(next) },
            successMessage: t('categories.messages.updated'),
          })
        },
      }),
      toggleColumn<CategoryItem, boolean>({
        accessorKey: 'isActive',
        header: () => t('categories.columns.isActive'),
        disabled: (row) => !helpers.can('edit', row),
        onUpdate: async (item, next) => {
          await helpers.optimisticPatch({
            id: item.id,
            data: { isActive: next },
            successMessage: t('categories.messages.updated'),
            undoData: { isActive: item.isActive },
          })
        },
      }),
      dateTimeColumn<CategoryItem, string>({
        accessorKey: 'updatedAt',
        header: () => t('categories.columns.updatedAt'),
        sortable: true,
        since: true,
      }),
      actionsColumn<CategoryItem>({
        header: () => t('categories.columns.actions'),
        actions: [
          {
            key: 'edit',
            label: () => t('actions.edit'),
            icon: Pencil,
            visible: (row) => helpers.can('edit', row),
            onClick: (item) => helpers.openEdit(item),
          },
          {
            key: 'delete',
            label: () => t('actions.delete'),
            icon: Trash2,
            grouped: true,
            variant: 'destructive',
            visible: (row) => helpers.can('delete', row),
            onClick: (item) => helpers.confirmDelete(item),
          },
        ],
      }),
    ],
    tabs: ({ t }) => [
      { key: 'all', label: t('categories.tabs.all') },
      { key: 'active', label: t('categories.tabs.active'), filterKey: 'isActive', value: 'true' },
      {
        key: 'inactive',
        label: t('categories.tabs.inactive'),
        filterKey: 'isActive',
        value: 'false',
      },
    ],
    filters: ({ t }) => [
      {
        kind: 'ternary',
        key: 'isActive',
        label: t('categories.facets.isActive'),
        mode: 'boolean',
        trueLabel: t('categories.facets.active'),
        falseLabel: t('categories.facets.inactive'),
      },
      {
        kind: 'ternary',
        key: 'parentId',
        label: t('categories.facets.parentId'),
        mode: 'nullable',
        trueLabel: t('categories.facets.childOnly'),
        falseLabel: t('categories.facets.rootOnly'),
      },
    ],
    emptyState: ({ t, helpers }) => ({
      actions: helpers.can('create')
        ? [
            {
              key: 'create',
              label: t('categories.createBtn'),
              icon: Plus,
              onClick: helpers.openCreate,
            },
          ]
        : [],
    }),
    bulkActions: ({ t, helpers }) => [
      {
        key: 'enable',
        label: t('categories.bulk.enable'),
        icon: CheckCircle2,
        handler: async (ids) => {
          await helpers.runBulk('enable', ids, (id) =>
            helpers.dataProvider.update('categories', id, { isActive: true }),
          )
        },
      },
      {
        key: 'disable',
        label: t('categories.bulk.disable'),
        icon: PowerOff,
        handler: async (ids) => {
          await helpers.runBulk('disable', ids, (id) =>
            helpers.dataProvider.update('categories', id, { isActive: false }),
          )
        },
      },
      {
        key: 'delete',
        label: t('categories.bulk.delete'),
        icon: Trash2,
        variant: 'destructive',
        requireConfirm: true,
        handler: async (ids) => {
          await helpers.runBulk('delete', ids, (id) =>
            helpers.dataProvider.deleteOne('categories', id),
          )
        },
      },
    ],
  },
  form: {
    presentation: 'dialog',
    validationSchema: categoryFormSchema,
    createTitle: () => i18n.global.t('categories.form.createTitle'),
    editTitle: (editing) => i18n.global.t('categories.form.editTitle', { name: editing.name }),
    description: () => i18n.global.t('categories.form.description'),
    toFormValues: (editing) => ({
      name: editing?.name ?? '',
      slug: editing?.slug ?? '',
      parentId: editing?.parentId ?? NO_PARENT_VALUE,
      description: editing?.description ?? '',
      sortOrder: editing?.sortOrder ?? 10,
      isActive: editing?.isActive ?? true,
    }),
    toCreatePayload: (values) => toCategoryPayload(values),
    toUpdatePayload: (values) => toCategoryPayload(values),
    schema: (editing, { t, deps }) => {
      const availableParents = computed(() =>
        deps.parentOptions.items.value.filter((c) => c.id !== editing?.id),
      )
      return [
        formGrid({
          columns: 2,
          children: [
            textInput<CategoryFormValues>({
              name: 'name',
              label: () => t('categories.form.nameLabel'),
              placeholder: () => t('categories.form.namePlaceholder'),
              required: true,
            }),
            textInput<CategoryFormValues>({
              name: 'slug',
              label: () => t('categories.form.slugLabel'),
              placeholder: () => t('categories.form.slugPlaceholder'),
              hint: () => t('categories.form.slugHint'),
              required: true,
            }),
            selectField<CategoryFormValues>({
              name: 'parentId',
              label: () => t('categories.form.parentLabel'),
              options: () => [
                { label: t('categories.form.rootOption'), value: NO_PARENT_VALUE },
                ...availableParents.value.map((cat) => ({
                  label: cat.name,
                  value: cat.id,
                })),
              ],
            }),
            numberInput<CategoryFormValues>({
              name: 'sortOrder',
              label: () => t('categories.form.sortLabel'),
              min: 0,
              max: 9999,
              step: 1,
            }),
            textarea<CategoryFormValues>({
              name: 'description',
              label: () => t('categories.form.descLabel'),
              placeholder: () => t('categories.form.descPlaceholder'),
              rows: 3,
              columnSpan: 'full',
            }),
            toggle<CategoryFormValues>({
              name: 'isActive',
              label: () => t('categories.form.activeLabel'),
              description: () => t('categories.form.activeHint'),
              columnSpan: 'full',
            }),
          ],
        }),
      ]
    },
  },
})
