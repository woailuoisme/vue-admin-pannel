import { defineAsyncComponent, h } from 'vue'
import { Ban, ShoppingCart } from '@lucide/vue'
import { z } from 'zod'
import { Action } from '@/components/action'
import {
  ComboboxField,
  CustomField,
  Grid,
  NumberInput,
  RepeaterField,
  TextareaInput,
  TextInput,
} from '@/components/form'
import { CustomEntry, RepeatableEntry, Section, TextEntry } from '@/components/infolist'
import {
  defineResource,
  resourceBulkDeleteAction,
  resourceBulkPatchAction,
  resourceDeleteAction,
  resourcePreviewAction,
  resourceViewAction,
  useResourceSelect,
} from '@/components/resource'
import {
  ActionsColumn,
  DateTimeColumn,
  MoneyColumn,
  NumberColumn,
  NumberConstraint,
  QueryBuilder,
  SelectFilter,
  StatusColumn,
  TextColumn,
  TextConstraint,
} from '@/components/table'
import { overviewKeys } from '@/features/overview/keys'
import type { ProductItem } from '@/features/products/resource'
import type { UserItem } from '@/features/users/resource'
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'
import { zMsg } from '@/lib/validation'
import { i18n } from '@/locales'
import { ORDER_STATUS_CATALOG, ORDER_TRANSITIONS, type OrderStatus } from './status'
const OrderLocationField = defineAsyncComponent(() => import('./OrderLocationField.vue'))
const OrderLogisticsCard = defineAsyncComponent(() => import('./OrderLogisticsCard.vue'))

export { ORDER_STATUS_CATALOG, ORDER_TRANSITIONS, type OrderStatus }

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
  userId: z.string().min(1, zMsg('validation.customerRequired')),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, zMsg('validation.productRequired')),
        quantity: z.number().int().min(1, zMsg('validation.quantityMin')).max(999),
      }),
    )
    .min(1, zMsg('validation.itemsMin')),
  shippingAddress: z.string().trim().min(5, zMsg('validation.addressMin')),
  notes: z.string().max(300, zMsg('validation.maxChars300')),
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
  i18nPrefix: 'orders',
  invalidateKeys: [overviewKeys.all],
  meta: {
    icon: ShoppingCart,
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
  setup(ctx) {
    return {
      users: useResourceSelect<UserItem>({
        resource: 'users',
        filter: { status: 'active' },
        enabled: ctx?.formActive,
      }),
      products: useResourceSelect<ProductItem>({
        resource: 'products',
        filter: { status: 'active' },
        enabled: ctx?.formActive,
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
      TextColumn.make<OrderListItem, string>('orderNo')
        .label(() => t('orders.columns.orderNo'))
        .sortable()
        .mono()
        .copyable('hover')
        .to((row) => `/orders/${row.id}`),
      TextColumn.make<OrderListItem, string>('customerName')
        .label(() => t('orders.columns.customerName'))
        .minSize(180)
        .leading({
          circular: true,
          fallback: (val) =>
            String(val ?? '')
              .slice(0, 1)
              .toUpperCase(),
        })
        .description((row) => row.customerEmail)
        .exportUsing((row) => `${row.customerName} (${row.customerEmail})`),
      NumberColumn.make<OrderListItem>('itemCount')
        .label(() => t('orders.columns.itemCount'))
        .format((val) => t('orders.itemUnit', { count: val }))
        .summary(['sum']),
      MoneyColumn.make<OrderListItem>('totalCents')
        .label(() => t('orders.columns.totalCents'))
        .headerTooltip(() => t('orders.totalTooltip'))
        .sortable()
        .summary(['sum', 'average']),
      StatusColumn.make<OrderListItem, OrderStatus>('status')
        .label(() => t('orders.columns.status'))
        .options(ORDER_STATUS_CATALOG.toColumnOptions()),
      DateTimeColumn.make<OrderListItem>('createdAt')
        .label(() => t('orders.columns.createdAt'))
        .sortable()
        .since(),
      ActionsColumn.make<OrderListItem>(() => t('orders.columns.actions')).actions([
        resourcePreviewAction(helpers, () => t('orders.previewAction')),
        resourceViewAction<OrderListItem>((item) => `/orders/${item.id}`, { grouped: true }),
        resourceDeleteAction(helpers),
      ]),
    ],
    tabs: ({ t }) => ORDER_STATUS_CATALOG.toTabs('status', () => t('orders.tabs.all')),
    filters: ({ t }) => [
      SelectFilter.make('status')
        .label(() => t('orders.facets.status'))
        .options(ORDER_STATUS_CATALOG.toLazyFilterOptions()),
      SelectFilter.make('createdAt')
        .label(() => t('orders.facets.createdAt'))
        .single()
        .options([
          { label: () => t('orders.facets.last7d'), value: buildDateWindowFilter(7) },
          { label: () => t('orders.facets.last30d'), value: buildDateWindowFilter(30) },
          { label: () => t('orders.facets.last90d'), value: buildDateWindowFilter(90) },
        ]),
      QueryBuilder.make('advanced')
        .label(() => t('table.queryBuilder.label'))
        .constraints([
          TextConstraint.make('orderNo').label(() => t('orders.columns.orderNo')),
          TextConstraint.make('customerName').label(() => t('orders.columns.customerName')),
          NumberConstraint.make('totalCents').label(() => t('orders.columns.totalCents')),
          NumberConstraint.make('itemCount').label(() => t('orders.columns.itemCount')),
        ]),
    ],
    groupingOptions: ({ t }) => [
      { columnId: 'status', label: t('orders.columns.status') },
      { columnId: 'customerName', label: t('orders.columns.customerName') },
    ],
    bulkActions: ({ t, helpers }) => [
      resourceBulkPatchAction('cancel', helpers, {
        label: () => t('orders.bulk.cancel'),
        icon: Ban,
        patch: { status: 'cancelled' },
        requiresConfirmation: true,
      }),
      resourceBulkDeleteAction(helpers, () => t('orders.bulk.delete')),
    ],
  },
  form: {
    allowEdit: false,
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
      const getActiveProducts = () =>
        deps.products.items.value.filter((p) => p.status !== 'archived')
      return [
        Grid.make<OrderCreateFormValues>(1).schema([
          ComboboxField.make<OrderCreateFormValues, string>('userId')
            .label(() => t('orders.form.customerLabel'))
            .placeholder(() => t('orders.form.customerPlaceholder'))
            .emptyText(() => t('orders.form.customerEmpty'))
            .required()
            .options(() =>
              deps.users.items.value.map((u) => ({
                label: `${u.name} (${u.email})`,
                value: u.id,
              })),
            ),
          RepeaterField.make<OrderCreateFormValues, OrderCreateFormValues['items'][number]>('items')
            .label(() => t('orders.form.itemsLabel'))
            .addLabel(() => t('orders.form.addItemLabel'))
            .minItems(1)
            .maxItems(10)
            .columns(3)
            .reorderable()
            .cloneable()
            .itemLabel((idx, line) => {
              const found = getActiveProducts().find((p) => p.id === line.productId)
              return found ? `#${idx + 1} · ${found.name}` : `#${idx + 1}`
            })
            .defaultItem(() => ({
              productId: getActiveProducts()[0]?.id ?? '',
              quantity: 1,
            }))
            .schema([
              ComboboxField.make<OrderCreateFormValues['items'][number], string>('productId')
                .label(() => t('orders.form.productLabel'))
                .placeholder(() => t('orders.form.productPlaceholder'))
                .emptyText(() => t('orders.form.productEmpty'))
                .columnSpan(2)
                .options(() =>
                  getActiveProducts().map((p) => ({
                    label: `${p.name} · ${formatCurrencyCents(p.priceCents, locale.value)}`,
                    value: p.id,
                  })),
                ),
              NumberInput.make<OrderCreateFormValues['items'][number]>('quantity')
                .label(() => t('orders.form.quantityLabel'))
                .min(1)
                .max(999)
                .step(1),
            ]),
          CustomField.make<OrderCreateFormValues>('_summary')
            .label(() => t('orders.form.totalLabel'))
            .render(({ values }) =>
              formatCurrencyCents(
                computeEstimatedTotalCents(values.items, getActiveProducts()),
                locale.value,
              ),
            ),
          TextInput.make<OrderCreateFormValues>('shippingAddress')
            .label(() => t('orders.form.addressLabel'))
            .placeholder(() => t('orders.form.addressPlaceholder'))
            .required(),
          CustomField.make<OrderCreateFormValues>('_locationPicker')
            .label(() => t('orders.form.pickLocationLabel'))
            .render(({ setFieldValue }) =>
              h(OrderLocationField, {
                onSelectAddress: (address: string) => setFieldValue('shippingAddress', address),
              }),
            ),
          TextareaInput.make<OrderCreateFormValues>('notes')
            .label(() => t('orders.form.notesLabel'))
            .placeholder(() => t('orders.form.notesPlaceholder'))
            .rows(2)
            .maxRows(5)
            .autosize(),
        ]),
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
    headerSubtitle: (record, { t, locale }) =>
      `${t('orders.detail.orderId')}: ${record.id} · ${formatUtcDateTime(record.createdAt, locale.value)}`,
    statusBadge: (record) => ({
      label: i18n.global.t(`orders.status.${record.status}`),
      variant: ORDER_STATUS_CATALOG.getVariant(record.status),
    }),
    headerActions: (record, { t, optimisticPatch, updating, can }) => {
      if (!can('edit', record)) return []
      return ORDER_TRANSITIONS[record.status].map((item) => {
        const targetIcon = ORDER_STATUS_CATALOG.get(item.target)?.icon
        const action = Action.make<OrderDetail>(`transition-${item.target}`)
          .label(() => t(`orders.detail.transitions.${item.target}`))
          .variant(item.variant)
          .size('sm')
          .disabled(() => Boolean(updating.value))
          .requiresConfirmation(item.target === 'cancelled')
          .confirmTitle(() => t('orders.detail.cancelConfirmTitle'))
          .confirmDescription((ctx) =>
            t('orders.detail.cancelConfirmDesc', { orderNo: ctx.orderNo }),
          )
          .handler(async () => {
            try {
              await optimisticPatch({
                id: record.id,
                data: { status: item.target },
                successMessage: t('orders.messages.updated'),
              })
            } catch {
              // 错误提示与快照回滚已在 useResourceMutations 内处理
            }
          })
        return targetIcon ? action.icon(targetIcon) : action
      })
    },
    infolist: (record, { t }) => [
      Section.make<OrderDetail>(() => t('orders.detail.customerSection'))
        .columns(2)
        .schema([
          TextEntry.make<OrderDetail, 'id'>('id')
            .label(() => t('orders.detail.orderId'))
            .mono()
            .copyable(),
          TextEntry.make<OrderDetail, 'createdAt'>('createdAt')
            .label(() => t('orders.detail.createdAt'))
            .dateTime()
            .since(),
          TextEntry.make<OrderDetail>('customer.name')
            .label(() => t('orders.detail.customerName'))
            .placeholder(() => t('orders.detail.unknownCustomer')),
          TextEntry.make<OrderDetail>('customer.email')
            .label(() => t('orders.detail.customerEmail'))
            .copyable()
            .placeholder('—'),
          TextEntry.make<OrderDetail, 'shippingAddress'>('shippingAddress')
            .label(() => t('orders.detail.shippingAddress'))
            .columnSpan('full'),
          TextEntry.make<OrderDetail, 'notes'>('notes')
            .label(() => t('orders.detail.notes'))
            .columnSpan('full')
            .hidden((r) => !r.notes),
        ]),
      RepeatableEntry.make<OrderDetail, OrderLineItem>('items')
        .label(() => t('orders.detail.itemsSection', { count: record.itemCount }))
        .layout('table')
        .columnSpan('full')
        .schema([
          CustomEntry.make<OrderLineItem, 'productName'>('productName')
            .label(() => t('orders.detail.productHeader'))
            .render((line) =>
              h('div', { class: 'flex flex-col' }, [
                h('span', { class: 'font-medium' }, String(line.productName ?? '')),
                h(
                  'span',
                  { class: 'font-mono text-xs text-muted-foreground' },
                  String(line.sku ?? ''),
                ),
              ]),
            ),
          TextEntry.make<OrderLineItem, 'unitPriceCents'>('unitPriceCents')
            .label(() => t('orders.detail.unitPrice'))
            .money()
            .align('end'),
          TextEntry.make<OrderLineItem, 'quantity'>('quantity')
            .label(() => t('orders.detail.quantity'))
            .numeric()
            .align('end')
            .format((val) => `× ${Number(val ?? 0)}`),
          TextEntry.make<OrderLineItem, 'subtotalCents'>('subtotalCents')
            .label(() => t('orders.detail.subtotal'))
            .money()
            .align('end'),
        ]),
    ],
    extraComponent: OrderLogisticsCard,
    footerSummary: (record, { t, locale }) => ({
      label: t('orders.detail.orderTotal'),
      value: formatCurrencyCents(record.totalCents, locale.value),
    }),
  },
})
