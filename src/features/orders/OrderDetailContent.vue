<script setup lang="ts">
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatCurrencyCents, formatUtcDateTime } from '@/lib/format'
import { ORDER_STATUS_META, ORDER_TRANSITIONS, type OrderDetail, type OrderStatus } from './api'

const props = defineProps<{
  order: OrderDetail
  updating?: boolean
}>()

const emit = defineEmits<{
  transition: [status: OrderStatus]
}>()

const transitions = computed(() => ORDER_TRANSITIONS[props.order.status])
const statusMeta = computed(() => ORDER_STATUS_META[props.order.status])
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-col gap-1">
        <div class="flex items-center gap-2">
          <span class="font-mono text-base font-semibold">{{ order.orderNo }}</span>
          <Badge :variant="statusMeta.variant">{{ statusMeta.label }}</Badge>
        </div>
        <span class="text-xs text-muted-foreground">
          订单 ID: {{ order.id }} · 创建于 {{ formatUtcDateTime(order.createdAt) }}
        </span>
      </div>

      <div v-if="transitions.length > 0" class="flex flex-wrap items-center gap-2">
        <Button
          v-for="action in transitions"
          :key="action.target"
          :variant="action.variant"
          size="sm"
          :disabled="updating"
          @click="emit('transition', action.target)"
        >
          <Spinner v-if="updating" data-icon="inline-start" />
          {{ action.label }}
        </Button>
      </div>
    </div>

    <Separator />

    <div class="grid grid-cols-1 gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2">
      <div class="flex flex-col gap-1">
        <span class="text-xs text-muted-foreground">下单客户</span>
        <span class="text-sm font-medium">{{ order.customer?.name || '未知客户' }}</span>
        <span class="text-xs text-muted-foreground">{{ order.customer?.email }}</span>
      </div>
      <div class="flex flex-col gap-1">
        <span class="text-xs text-muted-foreground">收货地址</span>
        <span class="text-sm">{{ order.shippingAddress }}</span>
        <span v-if="order.notes" class="text-xs text-muted-foreground">
          备注：{{ order.notes }}
        </span>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <h3 class="text-sm font-medium">商品明细 ({{ order.itemCount }} 件)</h3>
      <div class="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>商品</TableHead>
              <TableHead class="text-right">单价</TableHead>
              <TableHead class="text-right">数量</TableHead>
              <TableHead class="text-right">小计</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="item in order.items" :key="item.id">
              <TableCell>
                <div class="flex flex-col">
                  <span class="font-medium">{{ item.productName }}</span>
                  <span class="font-mono text-xs text-muted-foreground">{{ item.sku }}</span>
                </div>
              </TableCell>
              <TableCell class="text-right tabular-nums">
                {{ formatCurrencyCents(item.unitPriceCents) }}
              </TableCell>
              <TableCell class="text-right tabular-nums">× {{ item.quantity }}</TableCell>
              <TableCell class="text-right font-medium tabular-nums">
                {{ formatCurrencyCents(item.subtotalCents) }}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <div class="flex items-center justify-end gap-3 pt-2 text-sm">
        <span class="text-muted-foreground">订单合计</span>
        <span class="text-lg font-bold tabular-nums">
          {{ formatCurrencyCents(order.totalCents) }}
        </span>
      </div>
    </div>
  </div>
</template>
