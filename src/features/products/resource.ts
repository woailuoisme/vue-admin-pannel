import { h } from 'vue'
import { Archive, CheckCircle2, FileEdit, Package, Pencil, Sparkles, Trash2 } from '@lucide/vue'
import { z } from 'zod'
import {
  combobox,
  formSection,
  numberInput,
  textarea,
  textInput,
  toggleButtons,
} from '@/components/form'
import { defineResource, useResourceSelect } from '@/components/resource'
import {
  actionsColumn,
  dateTimeColumn,
  moneyColumn,
  progressColumn,
  selectColumn,
  selectionColumn,
  textColumn,
  textInputColumn,
  type StatusDotTone,
} from '@/components/table'
import { Badge } from '@/components/ui/badge'
import type { CategoryItem } from '@/features/categories/resource'
import { centsToDecimalString, decimalStringToCents, formatCurrencyCents } from '@/lib/format'
import { i18n } from '@/locales'

export type ProductStatus = 'draft' | 'active' | 'archived'

export interface ProductItem {
  id: string
  sku: string
  name: string
  categoryId: string
  categoryName: string
  priceCents: number
  stock: number
  status: ProductStatus
  description: string | null
  createdAt: string
  updatedAt: string
}

export const productFormSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2, { error: () => i18n.global.t('validation.skuMin') })
    .max(40)
    .regex(/^[A-Z0-9-]+$/, { error: () => i18n.global.t('validation.skuFormat') }),
  name: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.productNameRequired') })
    .max(100),
  categoryId: z.string().min(1, { error: () => i18n.global.t('validation.categoryRequired') }),
  priceYuan: z
    .string()
    .trim()
    .refine(
      (val) => {
        const cents = decimalStringToCents(val)
        return Number.isFinite(cents) && cents >= 0
      },
      { error: () => i18n.global.t('validation.priceInvalid') },
    ),
  stock: z
    .number()
    .int({ error: () => i18n.global.t('validation.stockInt') })
    .min(0, { error: () => i18n.global.t('validation.stockNonNegative') }),
  status: z.enum(['draft', 'active', 'archived']),
  description: z.string().max(500, { error: () => i18n.global.t('validation.maxChars500') }),
})

export type ProductFormValues = z.infer<typeof productFormSchema>

export interface ProductPayload {
  sku: string
  name: string
  categoryId: string
  priceCents: number
  stock: number
  status: ProductStatus
  description: string | null
}

const STATUS_VARIANT: Record<ProductStatus, 'default' | 'secondary' | 'outline'> = {
  active: 'default',
  draft: 'outline',
  archived: 'secondary',
}

const STATUS_DOT: Record<ProductStatus, StatusDotTone> = {
  active: 'success',
  draft: 'warning',
  archived: 'neutral',
}

function toProductPayload(values: ProductFormValues): ProductPayload {
  return {
    sku: values.sku.trim().toUpperCase(),
    name: values.name.trim(),
    categoryId: values.categoryId,
    priceCents: decimalStringToCents(values.priceYuan),
    stock: Number(values.stock),
    status: values.status,
    description: values.description.trim() || null,
  }
}

export const productsResource = defineResource<
  ProductItem,
  ProductItem,
  ProductPayload,
  Partial<ProductPayload>,
  ProductFormValues,
  { categories: ReturnType<typeof useResourceSelect<CategoryItem>> }
>({
  name: 'products',
  invalidateKeys: [['categories'], ['overview']],
  meta: {
    groupKey: 'catalog',
    group: () => i18n.global.t('nav.catalog'),
    groupOrder: 10,
    order: 20,
    icon: Package,
    label: () => i18n.global.t('nav.products'),
    title: () => i18n.global.t('products.title'),
    description: () => i18n.global.t('products.description'),
    searchPlaceholder: () => i18n.global.t('products.searchPlaceholder'),
    createLabel: () => i18n.global.t('products.createBtn'),
  },
  messages: {
    created: () => i18n.global.t('products.messages.created'),
    updated: () => i18n.global.t('products.messages.updated'),
    deleted: () => i18n.global.t('products.messages.deleted'),
  },
  deleteConfirm: {
    title: () => i18n.global.t('products.deleteTitle'),
    description: (item) => i18n.global.t('products.deleteDesc', { name: item.name, sku: item.sku }),
  },
  globalSearch: {
    groupLabel: () => i18n.global.t('nav.commandProductsGroup'),
    getTitle: (item) => item.name,
    getSubtitle: (item) => item.sku,
    getTo: (item) => `/products?search=${encodeURIComponent(item.sku)}`,
  },
  setup() {
    return {
      categories: useResourceSelect<CategoryItem>({ resource: 'categories' }),
    }
  },
  table: {
    initialSort: [{ id: 'createdAt', desc: true }],
    defaultColumnOrder: [
      'name',
      'categoryName',
      'priceCents',
      'stockLevel',
      'stock',
      'status',
      'createdAt',
    ],
    columns: ({ t, helpers }) => [
      selectionColumn<ProductItem>(
        () => t('table.selectAll'),
        () => t('table.selectRow'),
      ),
      textColumn<ProductItem, string>({
        accessorKey: 'name',
        header: () => t('products.columns.name'),
        sortable: true,
        minSize: 220,
        limit: 36,
        leading: {
          circular: false,
          fallback: (val) =>
            String(val ?? '')
              .slice(0, 2)
              .toUpperCase(),
        },
        copyable: { format: (row) => row.sku, mode: 'hover' },
        description: (row) => row.sku,
      }),
      textColumn<ProductItem, string>({
        accessorKey: 'categoryName',
        header: () => t('products.columns.categoryName'),
        badge: { variant: 'outline' },
      }),
      moneyColumn<ProductItem, number>({
        accessorKey: 'priceCents',
        header: () => t('products.columns.priceCents'),
        headerTooltip: () => t('products.priceTooltip'),
        sortable: true,
        summary: ['average', 'range'],
      }),
      progressColumn<ProductItem, number>({
        id: 'stockLevel',
        accessorFn: (row) => row.stock,
        header: () => t('products.columns.stockLevel'),
        max: 200,
        lowThreshold: 14,
      }),
      textInputColumn<ProductItem, number>({
        accessorKey: 'stock',
        header: () => t('products.columns.stock'),
        sortable: true,
        type: 'number',
        min: 0,
        disabled: (row) => !helpers.can('edit', row),
        displayFormat: (val) => (val < 15 ? t('products.lowStock', { stock: val }) : String(val)),
        validate: (val) => (/^\d+$/.test(val) ? null : t('table.editable.mustBeNonNegativeInt')),
        summarizers: [
          {
            id: 'stockSum',
            type: 'sum',
            accessor: (row) => row.stock,
          },
        ],
        onUpdate: async (item, next) => {
          await helpers.optimisticPatch({
            id: item.id,
            data: { stock: Number(next) },
            successMessage: t('products.messages.updated'),
          })
        },
      }),
      selectColumn<ProductItem, ProductStatus>({
        accessorKey: 'status',
        header: () => t('products.columns.status'),
        statusDot: (val) => STATUS_DOT[val],
        badgeVariant: (val) => STATUS_VARIANT[val],
        disabled: (row) => !helpers.can('edit', row),
        options: [
          { label: t('products.status.active'), value: 'active' },
          { label: t('products.status.draft'), value: 'draft' },
          { label: t('products.status.archived'), value: 'archived' },
        ],
        onUpdate: async (item, next) => {
          const nextStatus = next as ProductStatus
          await helpers.optimisticPatch({
            id: item.id,
            data: { status: nextStatus },
            successMessage: t('products.messages.updated'),
            ...(nextStatus !== 'active' && item.status !== nextStatus
              ? { undoData: { status: item.status } }
              : {}),
          })
        },
      }),
      dateTimeColumn<ProductItem, string>({
        accessorKey: 'createdAt',
        header: () => t('products.columns.createdAt'),
        sortable: true,
        since: true,
      }),
      actionsColumn<ProductItem>({
        header: () => t('products.columns.actions'),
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
      { key: 'all', label: t('products.tabs.all') },
      { key: 'active', label: t('products.tabs.active'), filterKey: 'status', value: 'active' },
      { key: 'draft', label: t('products.tabs.draft'), filterKey: 'status', value: 'draft' },
      {
        key: 'archived',
        label: t('products.tabs.archived'),
        filterKey: 'status',
        value: 'archived',
      },
    ],
    filters: ({ t, deps }) => [
      {
        kind: 'select',
        key: 'categoryId',
        label: t('products.facets.categoryId'),
        searchable: true,
        options: deps.categories.items.value.map((c) => ({ label: c.name, value: c.id })),
      },
      {
        kind: 'select',
        key: 'status',
        label: t('products.facets.status'),
        options: [
          { label: t('products.status.active'), value: 'active' },
          { label: t('products.status.draft'), value: 'draft' },
          { label: t('products.status.archived'), value: 'archived' },
        ],
      },
      {
        kind: 'query-builder',
        key: 'advanced',
        label: t('table.queryBuilder.label'),
        constraints: [
          { field: 'name', label: t('products.columns.name'), type: 'text' },
          { field: 'priceCents', label: t('products.columns.priceCents'), type: 'number' },
          { field: 'stock', label: t('products.columns.stock'), type: 'number' },
        ],
      },
    ],
    gridConfig: ({ t, locale }) => ({
      columns: { sm: 1, md: 2, xl: 3 },
      title: (row) => row.name,
      subtitle: (row) => row.sku,
      badge: (row) =>
        h(Badge, { variant: STATUS_VARIANT[row.status] }, () => t(`products.status.${row.status}`)),
      stack: [
        { label: t('products.columns.categoryName'), render: (row) => row.categoryName },
        {
          label: t('products.columns.priceCents'),
          render: (row) => formatCurrencyCents(row.priceCents, locale.value),
        },
        { label: t('products.columns.stock'), render: (row) => String(row.stock) },
      ],
    }),
    bulkActions: ({ t, helpers }) => [
      {
        key: 'publish',
        label: t('products.bulk.publish'),
        icon: CheckCircle2,
        handler: async (ids) => {
          await helpers.runBulk('publish', ids, (id) =>
            helpers.dataProvider.update('products', id, { status: 'active' }),
          )
        },
      },
      {
        key: 'archive',
        label: t('products.bulk.archive'),
        icon: Archive,
        handler: async (ids) => {
          await helpers.runBulk('archive', ids, (id) =>
            helpers.dataProvider.update('products', id, { status: 'archived' }),
          )
        },
      },
      {
        key: 'delete',
        label: t('products.bulk.delete'),
        icon: Trash2,
        variant: 'destructive',
        requireConfirm: true,
        handler: async (ids) => {
          await helpers.runBulk('delete', ids, (id) =>
            helpers.dataProvider.deleteOne('products', id),
          )
        },
      },
    ],
    exportColumns: ({ t }) => [
      { key: 'sku', header: 'SKU', accessor: (row) => row.sku },
      { key: 'name', header: t('products.columns.name'), accessor: (row) => row.name },
      {
        key: 'categoryName',
        header: t('products.columns.categoryName'),
        accessor: (row) => row.categoryName,
      },
      {
        key: 'priceYuan',
        header: t('products.columns.priceCents'),
        accessor: (row) => centsToDecimalString(row.priceCents),
      },
      { key: 'stock', header: t('products.columns.stock'), accessor: (row) => row.stock },
      {
        key: 'status',
        header: t('products.columns.status'),
        accessor: (row) => t(`products.status.${row.status}`),
      },
    ],
  },
  form: {
    presentation: 'sheet',
    size: 'lg',
    fullscreen: 'toggle',
    scrollable: 'body',
    responsive: 'drawer',
    editOverlay: {
      size: 'xl',
    },
    validationSchema: productFormSchema,
    createTitle: () => i18n.global.t('products.form.createTitle'),
    editTitle: (editing) => i18n.global.t('products.form.editTitle', { sku: editing.sku }),
    description: () => i18n.global.t('products.form.description'),
    createSubmitLabel: () => i18n.global.t('products.form.createSubmit'),
    updateSubmitLabel: () => i18n.global.t('products.form.updateSubmit'),
    toFormValues: (editing, { deps }) => ({
      sku: editing?.sku ?? '',
      name: editing?.name ?? '',
      categoryId: editing?.categoryId ?? deps.categories.items.value[0]?.id ?? '',
      priceYuan: editing ? centsToDecimalString(editing.priceCents) : '99.00',
      stock: editing?.stock ?? 20,
      status: editing?.status ?? 'active',
      description: editing?.description ?? '',
    }),
    toCreatePayload: (values) => toProductPayload(values),
    toUpdatePayload: (values) => toProductPayload(values),
    schema: (editing, { t, deps }) => [
      formSection({
        heading: () => t('products.form.tabBasic'),
        columns: 2,
        children: [
          textInput<ProductFormValues>({
            name: 'sku',
            label: () => t('products.form.skuLabel'),
            placeholder: () => t('products.form.skuPlaceholder'),
            uppercase: true,
            required: true,
            disabled: () => Boolean(editing),
            suffixAction: editing
              ? undefined
              : {
                  icon: Sparkles,
                  tooltip: () => t('products.form.generateSku'),
                  onClick: ({ setValue }) => {
                    const suffix = String(Math.floor(1000 + Math.random() * 9000))
                    setValue(`PRD-${suffix}`)
                  },
                },
          }),
          toggleButtons<ProductFormValues>({
            name: 'status',
            label: () => t('products.form.statusLabel'),
            required: true,
            options: () => [
              { label: t('products.status.active'), value: 'active', icon: CheckCircle2 },
              { label: t('products.status.draft'), value: 'draft', icon: FileEdit },
              { label: t('products.status.archived'), value: 'archived', icon: Archive },
            ],
            colors: {
              active: 'success',
              draft: 'warning',
              archived: 'neutral',
            },
          }),
          textInput<ProductFormValues>({
            name: 'name',
            label: () => t('products.form.nameLabel'),
            placeholder: () => t('products.form.namePlaceholder'),
            required: true,
            columnSpan: 'full',
          }),
          combobox<ProductFormValues>({
            name: 'categoryId',
            label: () => t('products.form.categoryLabel'),
            placeholder: () => t('products.form.categoryPlaceholder'),
            emptyText: () => t('products.form.categoryEmpty'),
            required: true,
            columnSpan: 'full',
            options: () =>
              deps.categories.items.value.map((cat) => ({ label: cat.name, value: cat.id })),
          }),
          textarea<ProductFormValues>({
            name: 'description',
            label: () => t('products.form.descLabel'),
            placeholder: () => t('products.form.descPlaceholder'),
            rows: 3,
            maxRows: 6,
            autosize: true,
            columnSpan: 'full',
          }),
        ],
      }),
      formSection({
        heading: () => t('products.form.tabPricing'),
        columns: 2,
        children: [
          textInput<ProductFormValues>({
            name: 'priceYuan',
            label: () => t('products.form.priceLabel'),
            prefix: '¥',
            hint: () => t('products.form.priceHint'),
            required: true,
          }),
          numberInput<ProductFormValues>({
            name: 'stock',
            label: () => t('products.form.stockLabel'),
            min: 0,
            step: 1,
            required: true,
          }),
        ],
      }),
    ],
  },
})
