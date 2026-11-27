import { h } from 'vue'
import {
  Ban,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  ShoppingCart,
  Trash2,
  Truck,
  XCircle,
} from '@lucide/vue'
import { z } from 'zod'
import { defineAction } from '@/components/action'
import {
  combobox,
  customField,
  formGrid,
  numberInput,
  repeater,
  textarea,
  textInput,
} from '@/components/form'
import { customEntry, infoSection, repeatableEntry, textEntry } from '@/components/infolist'
import { defineResource, useResourceSelect } from '@/components/resource'
import {
  actionsColumn,
  dateTimeColumn,
  moneyColumn,
  numberColumn,
  selectionColumn,
  statusColumn,
  textColumn,
} from '@/components/table'
import type { ProductItem } from '@/features/products/resource'
import type { UserItem } from '@/features/users/resource'
import { centsToDecimalString, formatCurrencyCents, formatUtcDateTime } from '@/lib/format'
import { i18n } from '@/locales'
import OrderLocationField from './OrderLocationField.vue'
import OrderLogisticsCard from './OrderLogisticsCard.vue'

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled'

export interface OrderListItem {
  id: string
  orderNo: string
  userId: string
  customerName: string
  customerEmail: string
  status: OrderStatus
  totalCents: number
  itemCount: number
  shippingAddress: string
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface OrderLineItem {
  id: string
  orderId: string
  productId: string
  productName: string
  sku: string
  unitPriceCents: number
  quantity: number
  subtotalCents: number
}

export interface OrderDetail extends Omit<OrderListItem, 'customerName' | 'customerEmail'> {
  customer: {
    id: string
    name: string
    email: string
  } | null
  items: OrderLineItem[]
}

export const createOrderSchema = z.object({
  userId: z.string().min(1, { error: () => i18n.global.t('validation.customerRequired') }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, { error: () => i18n.global.t('validation.productRequired') }),
        quantity: z
          .number()
          .int()
          .min(1, { error: () => i18n.global.t('validation.quantityMin') })
          .max(999),
      }),
    )
    .min(1, { error: () => i18n.global.t('validation.itemsMin') }),
  shippingAddress: z
    .string()
    .trim()
    .min(5, { error: () => i18n.global.t('validation.addressMin') }),
  notes: z.string().max(300, { error: () => i18n.global.t('validation.maxChars300') }),
})

export type OrderCreateFormValues = z.infer<typeof createOrderSchema>

export interface CreateOrderPayload {
  userId: string
  shippingAddress: string
  notes: string | null
  items: Array<{ productId: string; quantity: number }>
}

export interface PatchOrderPayload {
  status?: OrderStatus
  shippingAddress?: string
  notes?: string | null
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { variant: 'default' | 'secondary' | 'outline' | 'destructive' }
> = {
  pending: { variant: 'outline' },
  paid: { variant: 'secondary' },
  shipped: { variant: 'default' },
  completed: { variant: 'secondary' },
  cancelled: { variant: 'destructive' },
}

export const ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly { target: OrderStatus; variant: 'default' | 'destructive' | 'outline' }[]
> = {
  pending: [
    { target: 'paid', variant: 'default' },
    { target: 'cancelled', variant: 'destructive' },
  ],
  paid: [
    { target: 'shipped', variant: 'default' },
    { target: 'cancelled', variant: 'destructive' },
  ],
  shipped: [{ target: 'completed', variant: 'default' }],
  completed: [],
  cancelled: [],
}

const TRANSITION_ICONS: Record<OrderStatus, typeof Check> = {
  pending: Check,
  paid: CheckCircle2,
  shipped: Truck,
  completed: Check,
  cancelled: XCircle,
}

function buildDateWindowFilter(daysAgo: number): string {
  const date = new Date()
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return `>=${date.toISOString()}`
}

function computeEstimatedTotalCents(lines: unknown, products: readonly ProductItem[]): number {
  if (!Array.isArray(lines)) return 0
  const priceMap = new Map(products.map((p) => [p.id, p.priceCents] as const))
  return lines.reduce((sum, item) => {
    const line = item as { productId?: string; quantity?: number }
    const unit = line.productId ? (priceMap.get(line.productId) ?? 0) : 0
    return sum + unit * Math.max(0, Number(line.quantity) || 0)
  }, 0)
}

export const ordersResource = defineResource<
  OrderListItem,
  OrderDetail,
  CreateOrderPayload,
  PatchOrderPayload,
  OrderCreateFormValues,
  {
    users: ReturnType<typeof useResourceSelect<UserItem>>
    products: ReturnType<typeof useResourceSelect<ProductItem>>
  }
>({
  name: 'orders',
  invalidateKeys: [['overview']],
  meta: {
    groupKey: 'sales',
    group: () => i18n.global.t('nav.sales'),
    groupOrder: 20,
    order: 10,
    icon: ShoppingCart,
    label: () => i18n.global.t('nav.orders'),
    title: () => i18n.global.t('orders.title'),
    description: () => i18n.global.t('orders.description'),
    searchPlaceholder: () => i18n.global.t('orders.searchPlaceholder'),
    createLabel: () => i18n.global.t('orders.createBtn'),
  },
  messages: {
    created: () => i18n.global.t('orders.messages.created'),
    updated: () => i18n.global.t('orders.messages.updated'),
    deleted: () => i18n.global.t('orders.messages.deleted'),
  },
  deleteConfirm: {
    title: () => i18n.global.t('orders.deleteTitle'),
    description: (item) => i18n.global.t('orders.deleteDesc', { orderNo: item.orderNo }),
  },
  globalSearch: {
    groupLabel: () => i18n.global.t('nav.commandOrdersGroup'),
    monoTitle: true,
    getTitle: (item) => item.orderNo,
    getSubtitle: (item) => item.customerName,
    getTo: (item) => `/orders/${item.id}`,
  },
  setup() {
    return {
      users: useResourceSelect<UserItem>({
        resource: 'users',
        filter: { status: 'active' },
      }),
      products: useResourceSelect<ProductItem>({
        resource: 'products',
        filter: { status: 'active' },
      }),
    }
  },
  table: {
    initialSort: [{ id: 'createdAt', desc: true }],
    defaultColumnOrder: [
      'orderNo',
      'customerName',
      'itemCount',
      'totalCents',
      'status',
      'createdAt',
    ],
    filtersLayout: 'modal',
    prefetchOnRowHover: true,
    recordUrl: (row) => `/orders/${row.id}`,
    columns: ({ t, helpers }) => [
      selectionColumn<OrderListItem>(
        () => t('table.selectAll'),
        () => t('table.selectRow'),
      ),
      textColumn<OrderListItem, string>({
        accessorKey: 'orderNo',
        header: () => t('orders.columns.orderNo'),
        sortable: true,
        mono: true,
        copyable: 'hover',
        to: (row) => `/orders/${row.id}`,
      }),
      textColumn<OrderListItem, string>({
        accessorKey: 'customerName',
        header: () => t('orders.columns.customerName'),
        minSize: 180,
        leading: {
          circular: true,
          fallback: (val) =>
            String(val ?? '')
              .slice(0, 1)
              .toUpperCase(),
        },
        description: (row) => row.customerEmail,
      }),
      numberColumn<OrderListItem, number>({
        accessorKey: 'itemCount',
        header: () => t('orders.columns.itemCount'),
        format: (val) => t('orders.itemUnit', { count: val }),
        summary: ['sum'],
      }),
      moneyColumn<OrderListItem, number>({
        accessorKey: 'totalCents',
        header: () => t('orders.columns.totalCents'),
        headerTooltip: () => t('orders.totalTooltip'),
        sortable: true,
        summary: ['sum', 'average'],
      }),
      statusColumn<OrderListItem, OrderStatus>({
        accessorKey: 'status',
        header: () => t('orders.columns.status'),
        options: {
          pending: {
            label: () => t('orders.status.pending'),
            variant: ORDER_STATUS_META.pending.variant,
            dot: 'warning',
          },
          paid: {
            label: () => t('orders.status.paid'),
            variant: ORDER_STATUS_META.paid.variant,
            dot: 'info',
          },
          shipped: {
            label: () => t('orders.status.shipped'),
            variant: ORDER_STATUS_META.shipped.variant,
            dot: 'info',
          },
          completed: {
            label: () => t('orders.status.completed'),
            variant: ORDER_STATUS_META.completed.variant,
            dot: 'success',
          },
          cancelled: {
            label: () => t('orders.status.cancelled'),
            variant: ORDER_STATUS_META.cancelled.variant,
            dot: 'danger',
          },
        },
      }),
      dateTimeColumn<OrderListItem, string>({
        accessorKey: 'createdAt',
        header: () => t('orders.columns.createdAt'),
        sortable: true,
        since: true,
      }),
      actionsColumn<OrderListItem>({
        header: () => t('orders.columns.actions'),
        actions: [
          {
            key: 'preview',
            label: () => t('orders.previewAction'),
            icon: Eye,
            onClick: (item) => helpers.openPreview(item.id),
          },
          {
            key: 'detail',
            label: () => t('actions.view'),
            icon: ExternalLink,
            grouped: true,
            to: (item) => `/orders/${item.id}`,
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
      { key: 'all', label: t('orders.tabs.all') },
      { key: 'pending', label: t('orders.tabs.pending'), filterKey: 'status', value: 'pending' },
      { key: 'paid', label: t('orders.tabs.paid'), filterKey: 'status', value: 'paid' },
      { key: 'shipped', label: t('orders.tabs.shipped'), filterKey: 'status', value: 'shipped' },
      {
        key: 'completed',
        label: t('orders.tabs.completed'),
        filterKey: 'status',
        value: 'completed',
      },
      {
        key: 'cancelled',
        label: t('orders.tabs.cancelled'),
        filterKey: 'status',
        value: 'cancelled',
      },
    ],
    filters: ({ t }) => [
      {
        kind: 'select',
        key: 'status',
        label: t('orders.facets.status'),
        options: [
          { label: t('orders.status.pending'), value: 'pending' },
          { label: t('orders.status.paid'), value: 'paid' },
          { label: t('orders.status.shipped'), value: 'shipped' },
          { label: t('orders.status.completed'), value: 'completed' },
          { label: t('orders.status.cancelled'), value: 'cancelled' },
        ],
      },
      {
        kind: 'select',
        key: 'createdAt',
        label: t('orders.facets.createdAt'),
        multiple: false,
        options: [
          { label: t('orders.facets.last7d'), value: buildDateWindowFilter(7) },
          { label: t('orders.facets.last30d'), value: buildDateWindowFilter(30) },
          { label: t('orders.facets.last90d'), value: buildDateWindowFilter(90) },
        ],
      },
      {
        kind: 'query-builder',
        key: 'advanced',
        label: t('table.queryBuilder.label'),
        constraints: [
          { field: 'orderNo', label: t('orders.columns.orderNo'), type: 'text' },
          { field: 'customerName', label: t('orders.columns.customerName'), type: 'text' },
          { field: 'totalCents', label: t('orders.columns.totalCents'), type: 'number' },
          { field: 'itemCount', label: t('orders.columns.itemCount'), type: 'number' },
        ],
      },
    ],
    groupingOptions: ({ t }) => [
      { columnId: 'status', label: t('orders.columns.status') },
      { columnId: 'customerName', label: t('orders.columns.customerName') },
    ],
    bulkActions: ({ t, helpers }) => [
      {
        key: 'cancel',
        label: t('orders.bulk.cancel'),
        icon: Ban,
        requireConfirm: true,
        handler: async (ids) => {
          await helpers.runBulk('cancel', ids, (id) =>
            helpers.dataProvider.update('orders', id, { status: 'cancelled' }),
          )
        },
      },
      {
        key: 'delete',
        label: t('orders.bulk.delete'),
        icon: Trash2,
        variant: 'destructive',
        requireConfirm: true,
        handler: async (ids) => {
          await helpers.runBulk('delete', ids, (id) => helpers.dataProvider.deleteOne('orders', id))
        },
      },
    ],
    exportColumns: ({ t }) => [
      { key: 'orderNo', header: t('orders.columns.orderNo'), accessor: (row) => row.orderNo },
      {
        key: 'customerName',
        header: t('orders.columns.customerName'),
        accessor: (row) => `${row.customerName} (${row.customerEmail})`,
      },
      {
        key: 'itemCount',
        header: t('orders.columns.itemCount'),
        accessor: (row) => row.itemCount,
      },
      {
        key: 'totalYuan',
        header: t('orders.columns.totalCents'),
        accessor: (row) => centsToDecimalString(row.totalCents),
      },
      {
        key: 'status',
        header: t('orders.columns.status'),
        accessor: (row) => t(`orders.status.${row.status}`),
      },
      {
        key: 'createdAt',
        header: t('orders.columns.createdAt'),
        accessor: (row) => row.createdAt,
      },
    ],
  },
  form: {
    presentation: 'dialog',
    size: 'xl',
    fullscreen: 'toggle',
    scrollable: 'body',
    responsive: 'drawer',
    validationSchema: createOrderSchema,
    createTitle: () => i18n.global.t('orders.form.createTitle'),
    description: () => i18n.global.t('orders.form.description'),
    createSubmitLabel: () => i18n.global.t('orders.form.submitLabel'),
    toFormValues: (_editing, { deps }) => {
      const firstActiveProduct = deps.products.items.value.find((p) => p.status !== 'archived')
      return {
        userId: deps.users.items.value[0]?.id ?? '',
        items: [
          {
            productId: firstActiveProduct?.id ?? '',
            quantity: 1,
          },
        ],
        shippingAddress: '',
        notes: '',
      }
    },
    toCreatePayload: (values) => ({
      userId: values.userId,
      items: values.items.map((line) => ({
        productId: line.productId,
        quantity: Number(line.quantity),
      })),
      shippingAddress: values.shippingAddress.trim(),
      notes: values.notes.trim() || null,
    }),
    schema: (_editing, { t, locale, deps }) => {
      const activeProducts = deps.products.items.value.filter((p) => p.status !== 'archived')
      return [
        formGrid({
          columns: 1,
          children: [
            combobox<OrderCreateFormValues>({
              name: 'userId',
              label: () => t('orders.form.customerLabel'),
              placeholder: () => t('orders.form.customerPlaceholder'),
              emptyText: () => t('orders.form.customerEmpty'),
              required: true,
              options: () =>
                deps.users.items.value.map((u) => ({
                  label: `${u.name} (${u.email})`,
                  value: u.id,
                })),
            }),
            repeater<OrderCreateFormValues>({
              name: 'items',
              label: () => t('orders.form.itemsLabel'),
              addLabel: () => t('orders.form.addItemLabel'),
              minItems: 1,
              maxItems: 10,
              columns: 3,
              reorderable: true,
              cloneable: true,
              itemLabel: (idx, line) => {
                const found = activeProducts.find((p) => p.id === line.productId)
                return found ? `#${idx + 1} · ${found.name}` : `#${idx + 1}`
              },
              defaultItem: () => ({
                productId: activeProducts[0]?.id ?? '',
                quantity: 1,
              }),
              fields: [
                combobox({
                  name: 'productId',
                  label: () => t('orders.form.productLabel'),
                  placeholder: () => t('orders.form.productPlaceholder'),
                  emptyText: () => t('orders.form.productEmpty'),
                  columnSpan: 2,
                  options: () =>
                    activeProducts.map((p) => ({
                      label: `${p.name} · ${formatCurrencyCents(p.priceCents, locale.value)}`,
                      value: p.id,
                    })),
                }),
                numberInput({
                  name: 'quantity',
                  label: () => t('orders.form.quantityLabel'),
                  min: 1,
                  max: 999,
                  step: 1,
                }),
              ],
            }),
            customField<OrderCreateFormValues>({
              name: '_summary',
              label: () => t('orders.form.totalLabel'),
              render: ({ values }) =>
                formatCurrencyCents(
                  computeEstimatedTotalCents(values.items, activeProducts),
                  locale.value,
                ),
            }),
            textInput<OrderCreateFormValues>({
              name: 'shippingAddress',
              label: () => t('orders.form.addressLabel'),
              placeholder: () => t('orders.form.addressPlaceholder'),
              required: true,
            }),
            customField<OrderCreateFormValues>({
              name: '_locationPicker',
              label: () => t('orders.form.pickLocationLabel'),
              render: () => h(OrderLocationField),
            }),
            textarea<OrderCreateFormValues>({
              name: 'notes',
              label: () => t('orders.form.notesLabel'),
              placeholder: () => t('orders.form.notesPlaceholder'),
              rows: 2,
              maxRows: 5,
              autosize: true,
            }),
          ],
        }),
      ]
    },
  },
  show: {
    pageTitle: (record, id) =>
      i18n.global.t('orders.detail.pageTitle', { orderNo: record?.orderNo ?? id }),
    pageDescription: () => i18n.global.t('orders.detail.pageDesc'),
    backToListLabel: () => i18n.global.t('orders.detail.backToList'),
    cardTitle: () => i18n.global.t('orders.detail.cardTitle'),
    cardDescription: () => i18n.global.t('orders.detail.cardDesc'),
    previewTitle: () => i18n.global.t('orders.preview.title'),
    previewDescription: () => i18n.global.t('orders.preview.description'),
    previewOverlay: {
      presentation: 'sheet',
      size: '2xl',
      fullscreen: 'toggle',
      scrollable: 'body',
      responsive: 'drawer',
    },
    openDetailLabel: () => i18n.global.t('orders.preview.openDetail'),
    loadFailedTitle: () => i18n.global.t('orders.detail.loadFailedTitle'),
    loadFailedDesc: () => i18n.global.t('orders.detail.loadFailedDesc'),
    skeletonWithMap: true,
    skeletonRows: 4,
    headerTitle: (record) => record.orderNo,
    headerTitleMono: true,
    headerSubtitle: (record, { t }) =>
      `${t('orders.detail.orderId')}: ${record.id} · ${formatUtcDateTime(record.createdAt)}`,
    statusBadge: (record) => ({
      label: i18n.global.t(`orders.status.${record.status}`),
      variant: ORDER_STATUS_META[record.status].variant,
    }),
    headerActions: (record, { t, optimisticPatch, updating, can }) => {
      if (!can('edit', record)) return []
      return ORDER_TRANSITIONS[record.status].map((item) =>
        defineAction<OrderDetail>({
          key: `transition-${item.target}`,
          label: () => t(`orders.detail.transitions.${item.target}`),
          icon: TRANSITION_ICONS[item.target],
          variant: item.variant,
          size: 'sm',
          disabled: () => Boolean(updating.value),
          requiresConfirmation: item.target === 'cancelled',
          confirmTitle: () => t('orders.detail.cancelConfirmTitle'),
          confirmDescription: (ctx) =>
            t('orders.detail.cancelConfirmDesc', { orderNo: ctx.orderNo }),
          handler: async () => {
            try {
              await optimisticPatch({
                id: record.id,
                data: { status: item.target },
                successMessage: t('orders.messages.updated'),
              })
            } catch {
              // 错误提示与快照回滚已在 useResourceMutations 内处理
            }
          },
        }),
      )
    },
    infolist: (record, { t }) => [
      infoSection<OrderDetail>({
        heading: () => t('orders.detail.customerSection'),
        columns: 2,
        children: [
          textEntry<OrderDetail>({
            name: 'id',
            label: () => t('orders.detail.orderId'),
            mono: true,
            copyable: true,
          }),
          textEntry<OrderDetail>({
            name: 'createdAt',
            label: () => t('orders.detail.createdAt'),
            dateTime: true,
            since: true,
          }),
          textEntry<OrderDetail>({
            name: 'customer.name',
            label: () => t('orders.detail.customerName'),
            placeholder: () => t('orders.detail.unknownCustomer'),
          }),
          textEntry<OrderDetail>({
            name: 'customer.email',
            label: () => t('orders.detail.customerEmail'),
            copyable: true,
            placeholder: '—',
          }),
          textEntry<OrderDetail>({
            name: 'shippingAddress',
            label: () => t('orders.detail.shippingAddress'),
            columnSpan: 'full',
          }),
          textEntry<OrderDetail>({
            name: 'notes',
            label: () => t('orders.detail.notes'),
            columnSpan: 'full',
            hidden: (r) => !r.notes,
          }),
        ],
      }),
      repeatableEntry<OrderDetail>({
        name: 'items',
        label: () => t('orders.detail.itemsSection', { count: record.itemCount }),
        layout: 'table',
        columnSpan: 'full',
        schema: [
          customEntry({
            name: 'productName',
            label: () => t('orders.detail.productHeader'),
            render: (line) =>
              h('div', { class: 'flex flex-col' }, [
                h('span', { class: 'font-medium' }, String(line.productName ?? '')),
                h(
                  'span',
                  { class: 'font-mono text-xs text-muted-foreground' },
                  String(line.sku ?? ''),
                ),
              ]),
          }),
          textEntry({
            name: 'unitPriceCents',
            label: () => t('orders.detail.unitPrice'),
            money: true,
            align: 'end',
          }),
          textEntry({
            name: 'quantity',
            label: () => t('orders.detail.quantity'),
            numeric: true,
            align: 'end',
            format: (val) => `× ${Number(val ?? 0)}`,
          }),
          textEntry({
            name: 'subtotalCents',
            label: () => t('orders.detail.subtotal'),
            money: true,
            align: 'end',
          }),
        ],
      }),
    ],
    extraComponent: OrderLogisticsCard,
    footerSummary: (record, { t, locale }) => ({
      label: t('orders.detail.orderTotal'),
      value: formatCurrencyCents(record.totalCents, locale.value),
    }),
  },
})
