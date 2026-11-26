<script setup lang="ts">
import { computed, h } from 'vue'
import { Check, CheckCircle2, Truck, XCircle } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  ActionGroup,
  ActionModalHost,
  defineAction,
  useActionRunner,
  type ActionConfig,
} from '@/components/action'
import {
  customEntry,
  infoSection,
  Infolist,
  repeatableEntry,
  textEntry,
  type InfolistNode,
} from '@/components/infolist'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { computeRouteDistanceKm, MapCanvas, MapLocationCard, MapRouteLayer } from '@/components/map'
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'
import { ORDER_STATUS_META, ORDER_TRANSITIONS, type OrderDetail, type OrderStatus } from './api'
import { resolveOrderLogisticsTrace } from './logistics-geo'

const props = defineProps<{
  order: OrderDetail
  updating?: boolean
}>()

const emit = defineEmits<{
  transition: [status: OrderStatus]
}>()

const { t, locale } = useI18n()
const actionRunner = useActionRunner<OrderDetail>()

const statusMeta = computed(() => ORDER_STATUS_META[props.order.status])
const logisticsTrace = computed(() => resolveOrderLogisticsTrace(props.order))
const routeDistanceKm = computed(() =>
  computeRouteDistanceKm(logisticsTrace.value.routeCoordinates),
)

const TRANSITION_ICONS: Record<OrderStatus, typeof Check> = {
  pending: Check,
  paid: CheckCircle2,
  shipped: Truck,
  completed: Check,
  cancelled: XCircle,
}

const transitionActions = computed<ActionConfig<OrderDetail>[]>(() =>
  ORDER_TRANSITIONS[props.order.status].map((item) =>
    defineAction<OrderDetail>({
      key: `transition-${item.target}`,
      label: () => t(`orders.detail.transitions.${item.target}`),
      icon: TRANSITION_ICONS[item.target],
      variant: item.variant,
      size: 'sm',
      disabled: () => Boolean(props.updating),
      requiresConfirmation: item.target === 'cancelled',
      confirmTitle: () => t('orders.detail.cancelConfirmTitle'),
      confirmDescription: (ctx) => t('orders.detail.cancelConfirmDesc', { orderNo: ctx.orderNo }),
      handler: () => {
        emit('transition', item.target)
      },
    }),
  ),
)

const infolistSchema = computed<InfolistNode<OrderDetail>[]>(() => [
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
        hidden: (record) => !record.notes,
      }),
    ],
  }),
  repeatableEntry<OrderDetail>({
    name: 'items',
    label: () => t('orders.detail.itemsSection', { count: props.order.itemCount }),
    layout: 'table',
    columnSpan: 'full',
    schema: [
      customEntry({
        name: 'productName',
        label: () => t('orders.detail.productHeader'),
        render: (line) =>
          h('div', { class: 'flex flex-col' }, [
            h('span', { class: 'font-medium' }, String(line.productName ?? '')),
            h('span', { class: 'font-mono text-xs text-muted-foreground' }, String(line.sku ?? '')),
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
])
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-col gap-1">
        <div class="flex items-center gap-2">
          <span class="font-mono text-base font-semibold">{{ order.orderNo }}</span>
          <Badge :variant="statusMeta.variant">
            {{ t(`orders.status.${order.status}`) }}
          </Badge>
        </div>
        <span class="text-xs text-muted-foreground">
          {{ t('orders.detail.orderId') }}: {{ order.id }} ·
          {{ formatUtcDateTime(order.createdAt) }}
        </span>
      </div>

      <ActionGroup
        v-if="transitionActions.length > 0"
        :actions="transitionActions"
        :context="order"
        :runner="actionRunner"
      />
    </div>

    <Separator />

    <Infolist
      :record="order as unknown as Record<string, unknown>"
      :schema="infolistSchema as unknown as InfolistNode<Record<string, unknown>>[]"
      :columns="2"
    />

    <MapLocationCard
      v-if="order.status === 'cancelled'"
      :title="t('orders.detail.shippingAddress')"
      :address="order.shippingAddress"
      :coordinates="logisticsTrace.destination"
      :badge="t(`orders.status.${order.status}`)"
      tone="danger"
      height-class="h-[200px]"
    />

    <Card v-else class="overflow-hidden">
      <CardHeader class="flex flex-wrap items-start justify-between gap-2 pb-3">
        <div class="flex flex-col gap-0.5">
          <CardTitle class="text-sm">{{ t('orders.detail.logisticsTitle') }}</CardTitle>
          <CardDescription class="text-xs">
            {{ t('orders.detail.logisticsDesc') }}
          </CardDescription>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" class="font-mono text-[11px] tabular-nums">
            {{ t('orders.detail.logisticsDistance', { km: routeDistanceKm.toFixed(1) }) }}
          </Badge>
          <Badge variant="secondary" class="text-[11px] tabular-nums">
            {{
              t('orders.detail.logisticsProgress', {
                percent: Math.round(logisticsTrace.progress * 100),
              })
            }}
          </Badge>
        </div>
      </CardHeader>
      <CardContent class="p-0">
        <MapCanvas
          :center="logisticsTrace.destination"
          :fit-coordinates="logisticsTrace.routeCoordinates"
          :fit-padding="40"
          height-class="h-[220px]"
          :show-fullscreen="false"
          :show-scale="false"
          class="rounded-none border-0 border-t"
        >
          <MapRouteLayer
            :coordinates="logisticsTrace.routeCoordinates"
            :progress="logisticsTrace.progress"
            :active="order.status === 'shipped'"
            :start-label="logisticsTrace.originHub.region"
            :end-label="t('orders.detail.logisticsDestination')"
          />
        </MapCanvas>
      </CardContent>
    </Card>

    <div class="flex items-center justify-end gap-3 pt-1 text-sm">
      <span class="text-muted-foreground">{{ t('orders.detail.orderTotal') }}</span>
      <span class="text-lg font-bold tabular-nums">
        {{ formatCurrencyCents(order.totalCents, locale) }}
      </span>
    </div>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
