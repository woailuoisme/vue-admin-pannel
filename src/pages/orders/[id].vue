<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { ArrowLeft } from '@lucide/vue'
import { RouterLink, useRoute } from 'vue-router'
import PageHeader from '@/components/admin/PageHeader.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useResourceMutations } from '@/composables/useResourceMutations'
import OrderDetailContent from '@/features/orders/OrderDetailContent.vue'
import {
  ordersApi,
  type CreateOrderPayload,
  type OrderListItem,
  type OrderStatus,
  type PatchOrderPayload,
} from '@/features/orders/api'

const route = useRoute('/orders/[id]')
const orderId = computed(() => String(route.params.id))

const detailQuery = useQuery({
  queryKey: computed(() => ['orders', 'detail', orderId.value] as const),
  queryFn: ({ signal }) => ordersApi.get(orderId.value, signal),
})

const { patchMutation } = useResourceMutations<
  OrderListItem,
  CreateOrderPayload,
  PatchOrderPayload
>({
  resource: 'orders',
  patchFn: ordersApi.patch,
  messages: {
    updated: '订单状态已更新',
  },
})

async function handleTransition(status: OrderStatus) {
  await patchMutation.mutateAsync({
    id: orderId.value,
    data: { status },
  })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      :title="`订单详情 · ${detailQuery.data.value?.orderNo ?? orderId}`"
      description="支持直接刷新深链访问，状态流转受后端幂等键与状态机约束"
    >
      <template #actions>
        <Button variant="outline" as-child>
          <RouterLink to="/orders">
            <ArrowLeft data-icon="inline-start" />
            返回列表
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <Skeleton v-if="detailQuery.isPending.value" class="h-80 w-full rounded-xl" />

    <Alert v-else-if="detailQuery.isError.value" variant="destructive">
      <AlertTitle>加载订单失败</AlertTitle>
      <AlertDescription>
        {{ detailQuery.error.value?.message || '未找到对应订单记录' }}
      </AlertDescription>
    </Alert>

    <Card v-else-if="detailQuery.data.value">
      <CardHeader>
        <CardTitle>订单明细与履约</CardTitle>
        <CardDescription>查看商品行项目、收货信息并执行状态流转操作</CardDescription>
      </CardHeader>
      <CardContent>
        <OrderDetailContent
          :order="detailQuery.data.value"
          :updating="patchMutation.isPending.value"
          @transition="handleTransition"
        />
      </CardContent>
    </Card>
  </div>
</template>
