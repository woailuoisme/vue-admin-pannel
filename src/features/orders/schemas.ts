import { defineAsyncComponent, h, type ComputedRef } from 'vue'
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
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'
import type { CreateOrderPayload, OrderDetail, OrderLineItem } from './api'

const OrderLocationField = defineAsyncComponent(() => import('./OrderLocationField.vue'))

export const createOrderSchema = z.object({
  userId: z.string().min(
    1,
    zMsg(() => m.validation_customer_required()),
  ),
  items: z
    .array(
      z.object({
        productId: z.string().min(
          1,
          zMsg(() => m.validation_product_required()),
        ),
        quantity: z
          .number()
          .int(zMsg(() => m.validation_quantity_int()))
          .min(
            1,
            zMsg(() => m.validation_quantity_min()),
          )
          .max(
            999,
            zMsg(() => m.validation_quantity_max999()),
          ),
      }),
    )
    .min(
      1,
      zMsg(() => m.validation_items_min()),
    ),
  shippingAddress: z
    .string()
    .trim()
    .min(
      5,
      zMsg(() => m.validation_address_min()),
    ),
  notes: z.string().max(
    300,
    zMsg(() => m.validation_max_chars300()),
  ),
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
  users: ComputedRef<readonly UserItem[]>,
  products: ComputedRef<readonly ProductItem[]>,
): FormSchemaInput<OrderCreateFormValues>[] {
  const getActiveProducts = () => products.value

  return [
    Grid.make<OrderCreateFormValues>(1).schema([
      ComboboxField.make<OrderCreateFormValues, string>('userId')
        .label(() => m.orders_form_customer_label())
        .placeholder(() => m.orders_form_customer_placeholder())
        .emptyText(() => m.orders_form_customer_empty())
        .required()
        .options(() =>
          users.value.map((u) => ({
            label: `${u.name} (${u.email})`,
            value: u.id,
          })),
        ),
      RepeaterField.make<OrderCreateFormValues, OrderCreateFormValues['items'][number]>('items')
        .label(() => m.orders_form_items_label())
        .addLabel(() => m.orders_form_add_item_label())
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
            .label(() => m.orders_form_product_label())
            .placeholder(() => m.orders_form_product_placeholder())
            .emptyText(() => m.orders_form_product_empty())
            .columnSpan(2)
            .options(() =>
              getActiveProducts().map((p) => ({
                label: `${p.name} · ${formatCurrencyCents(p.priceCents, currentLocale.value)}`,
                value: p.id,
              })),
            ),
          NumberInput.make<OrderCreateFormValues['items'][number]>('quantity')
            .label(() => m.orders_form_quantity_label())
            .min(1)
            .max(999)
            .step(1),
        ]),
      CustomField.make<OrderCreateFormValues>('_summary')
        .label(() => m.orders_form_total_label())
        .render(({ values }) =>
          formatCurrencyCents(computeEstimatedTotalCents(values.items, getActiveProducts()), currentLocale.value),
        ),
      TextInput.make<OrderCreateFormValues>('shippingAddress')
        .label(() => m.orders_form_address_label())
        .placeholder(() => m.orders_form_address_placeholder())
        .required(),
      CustomField.make<OrderCreateFormValues>('_locationPicker')
        .label(() => m.orders_form_pick_location_label())
        .render(({ setFieldValue }) =>
          h(OrderLocationField, {
            onSelectAddress: (address: string) => setFieldValue('shippingAddress', address),
          }),
        ),
      TextareaInput.make<OrderCreateFormValues>('notes')
        .label(() => m.orders_form_notes_label())
        .placeholder(() => m.orders_form_notes_placeholder())
        .rows(2)
        .maxRows(5)
        .autosize(),
    ]),
  ]
}

export function buildOrderInfolistSchema(record: OrderDetail): InfolistNodeInput<OrderDetail>[] {
  return [
    Section.make<OrderDetail>(() => m.orders_detail_customer_section())
      .columns(2)
      .schema([
        TextEntry.make<OrderDetail, 'id'>('id')
          .label(() => m.orders_detail_order_id())
          .mono()
          .copyable(),
        TextEntry.make<OrderDetail, 'createdAt'>('createdAt')
          .label(() => m.orders_detail_created_at())
          .dateTime()
          .since(),
        TextEntry.make<OrderDetail>('customer.name')
          .label(() => m.orders_detail_customer_name())
          .placeholder(() => m.orders_detail_unknown_customer()),
        TextEntry.make<OrderDetail>('customer.email')
          .label(() => m.orders_detail_customer_email())
          .copyable()
          .placeholder('—'),
        TextEntry.make<OrderDetail, 'shippingAddress'>('shippingAddress')
          .label(() => m.orders_detail_shipping_address())
          .columnSpan('full'),
        TextEntry.make<OrderDetail, 'notes'>('notes')
          .label(() => m.orders_detail_notes())
          .columnSpan('full')
          .hidden((r) => !r.notes),
      ]),
    RepeatableEntry.make<OrderDetail, OrderLineItem>('items')
      .label(() => m.orders_detail_items_section({ count: record.itemCount }))
      .layout('table')
      .columnSpan('full')
      .schema([
        CustomEntry.make<OrderLineItem, 'productName'>('productName')
          .label(() => m.orders_detail_product_header())
          .render((line) =>
            h('div', { class: 'flex flex-col' }, [
              h('span', { class: 'font-medium' }, String(line.productName ?? '')),
              h('span', { class: 'font-mono text-xs text-muted-foreground' }, String(line.sku ?? '')),
            ]),
          ),
        TextEntry.make<OrderLineItem, 'unitPriceCents'>('unitPriceCents')
          .label(() => m.orders_detail_unit_price())
          .money()
          .align('end'),
        TextEntry.make<OrderLineItem, 'quantity'>('quantity')
          .label(() => m.orders_detail_quantity())
          .numeric()
          .align('end')
          .format((val) => `× ${Number(val ?? 0)}`),
        TextEntry.make<OrderLineItem, 'subtotalCents'>('subtotalCents')
          .label(() => m.orders_detail_subtotal())
          .money()
          .align('end'),
      ]),
  ]
}
