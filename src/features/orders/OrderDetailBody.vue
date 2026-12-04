<script setup lang="ts">
import { computed, defineAsyncComponent, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Action, ActionGroup, ActionModalHost, useActionRunner } from '@/components/action'
import { Infolist } from '@/components/infolist'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { formatUtcDateTime } from '@/lib/date'
import { formatCurrencyCents } from '@/lib/format'
import type { OrderDetail } from './api'
import { buildOrderInfolistSchema } from './schemas'
import { ORDER_STATUS_CATALOG, ORDER_TRANSITIONS, type OrderStatus } from './status'

const OrderLogisticsCard = defineAsyncComponent(() => import('./OrderLogisticsCard.vue'))

const {
  record,
  canEdit = false,
  updating = false,
  onTransition,
} = defineProps<{
  record: OrderDetail
  canEdit?: boolean
  updating?: boolean
  onTransition: (id: string, nextStatus: OrderStatus) => Promise<unknown>
}>()

const { t, locale } = useI18n()
const actionRunner = useActionRunner<OrderDetail>()

watch(
  () => record.id,
  () => {
    actionRunner.reset()
  },
)

const subtitleText = computed(
  () => `${t('orders.detail.orderId')}: ${record.id} · ${formatUtcDateTime(record.createdAt, locale.value)}`,
)

const statusVariant = computed(() => ORDER_STATUS_CATALOG.getVariant(record.status))

const headerActions = computed<Action<OrderDetail>[]>(() => {
  if (!canEdit) return []
  return ORDER_TRANSITIONS[record.status].map((item) => {
    const targetIcon = ORDER_STATUS_CATALOG.get(item.target)?.icon
    const action = Action.make<OrderDetail>(`transition-${item.target}`)
      .label(() => t(`orders.detail.transitions.${item.target}`))
      .variant(item.variant)
      .size('sm')
      .disabled(() => updating)
      .requiresConfirmation(item.target === 'cancelled')
      .confirmTitle(() => t('orders.detail.cancelConfirmTitle'))
      .confirmDescription((ctx) => t('orders.detail.cancelConfirmDesc', { orderNo: ctx.orderNo }))
      .handler(async (ctx) => {
        try {
          await onTransition(ctx.id, item.target)
        } catch {
          // 错误提示与快照回滚已在 useCrudMutations 内处理
        }
      })
    return targetIcon ? action.icon(targetIcon) : action
  })
})

const infolistSchema = computed(() => buildOrderInfolistSchema(record, t))
const formattedTotal = computed(() => formatCurrencyCents(record.totalCents, locale.value))
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-col gap-1">
        <div class="flex items-center gap-2">
          <span class="font-mono text-base font-semibold">
            {{ record.orderNo }}
          </span>
          <Badge :variant="statusVariant">
            {{ t(`orders.status.${record.status}`) }}
          </Badge>
        </div>
        <span class="text-xs text-muted-foreground">
          {{ subtitleText }}
        </span>
      </div>

      <ActionGroup v-if="headerActions.length > 0" :actions="headerActions" :context="record" :runner="actionRunner" />
    </div>

    <Separator />

    <Infolist :record="record" :schema="infolistSchema" :columns="2" />

    <OrderLogisticsCard :record="record" />

    <div class="flex items-center justify-end gap-3 pt-1 text-sm">
      <span class="text-muted-foreground">{{ t('orders.detail.orderTotal') }}</span>
      <span class="text-lg font-bold tabular-nums">{{ formattedTotal }}</span>
    </div>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
