import { defineAsyncComponent, h, type ComputedRef, type Ref } from 'vue'
import { z } from 'zod'
import {
  ComboboxField,
  CustomField,
  Grid,
  NumberInput,
  RepeaterField,
  TextareaInput,
  TextInput,
  type FormSchemaInput,
} from '@/components/form'
import { CustomEntry, RepeatableEntry, Section, TextEntry, type InfolistNodeInput } from '@/components/infolist'
import type { ProductItem } from '@/features/products/api'
import type { UserItem } from '@/features/users/api'
import { formatCurrencyCents } from '@/lib/format'
import { zMsg } from '@/lib/validation'
import type { CreateOrderPayload, OrderDetail, OrderLineItem } from './api'

const OrderLocationField = defineAsyncComponent(() => import('./OrderLocationField.vue'))

export const createOrderSchema = z.object({
  userId: z.string().min(1, zMsg('validation.customerRequired')),
  items: z
    .array(
      z.object({
        productId: z.string().min(1, zMsg('validation.productRequired')),
        quantity: z
          .number()
          .int(zMsg('validation.quantityInt'))
          .min(1, zMsg('validation.quantityMin'))
          .max(999, zMsg('validation.quantityMax999')),
      }),
    )
    .min(1, zMsg('validation.itemsMin')),
  shippingAddress: z.string().trim().min(5, zMsg('validation.addressMin')),
  notes: z.string().max(300, zMsg('validation.maxChars300')),
})

export type OrderCreateFormValues = z.infer<typeof createOrderSchema>

export function computeEstimatedTotalCents(lines: unknown, products: readonly ProductItem[]): number {
  if (!Array.isArray(lines)) return 0
  const priceMap = new Map(products.map((p) => [p.id, p.priceCents] as const))
  return lines.reduce((sum, item) => {
    const line = item as { productId?: string; quantity?: number }
    const unit = line.productId ? (priceMap.get(line.productId) ?? 0) : 0
    return sum + unit * Math.max(0, Number(line.quantity) || 0)
  }, 0)
}

export function toOrderCreateFormValues(
  users: readonly UserItem[],
  products: readonly ProductItem[],
): OrderCreateFormValues {
  const firstActiveProduct = products[0]
  return {
    userId: users[0]?.id ?? '',
    items: [
      {
        productId: firstActiveProduct?.id ?? '',
        quantity: 1,
      },
    ],
    shippingAddress: '',
    notes: '',
  }
}

export function toCreateOrderPayload(values: OrderCreateFormValues): CreateOrderPayload {
  return {
    userId: values.userId,
    items: values.items.map((line) => ({
      productId: line.productId,
      quantity: Number(line.quantity),
    })),
    shippingAddress: values.shippingAddress.trim(),
    notes: values.notes.trim() || null,
  }
}

export function buildOrderCreateFormSchema(
  t: (key: string, params?: Record<string, unknown>) => string,
  locale: Ref<string>,
  users: ComputedRef<readonly UserItem[]>,
  products: ComputedRef<readonly ProductItem[]>,
): FormSchemaInput<OrderCreateFormValues>[] {
  const getActiveProducts = () => products.value

  return [
    Grid.make<OrderCreateFormValues>(1).schema([
      ComboboxField.make<OrderCreateFormValues, string>('userId')
        .label(() => t('orders.form.customerLabel'))
        .placeholder(() => t('orders.form.customerPlaceholder'))
        .emptyText(() => t('orders.form.customerEmpty'))
        .required()
        .options(() =>
          users.value.map((u) => ({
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
          formatCurrencyCents(computeEstimatedTotalCents(values.items, getActiveProducts()), locale.value),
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
}

export function buildOrderInfolistSchema(
  record: OrderDetail,
  t: (key: string, params?: Record<string, unknown>) => string,
): InfolistNodeInput<OrderDetail>[] {
  return [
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
              h('span', { class: 'font-mono text-xs text-muted-foreground' }, String(line.sku ?? '')),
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
  ]
}
