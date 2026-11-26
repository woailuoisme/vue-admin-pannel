<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { ArrowLeft } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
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

const { t } = useI18n()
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
  extraInvalidateKeys: [['overview']],
  patchFn: ordersApi.patch,
  messages: {
    updated: t('orders.messages.updated'),
  },
})

async function handleTransition(status: OrderStatus) {
  try {
    await patchMutation.mutateAsync({
      id: orderId.value,
      data: { status },
    })
  } catch {
    // Toast is already surfaced by useResourceMutations.onError
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      :title="t('orders.detail.pageTitle', { orderNo: detailQuery.data.value?.orderNo ?? orderId })"
      :description="t('orders.detail.pageDesc')"
    >
      <template #actions>
        <Button variant="outline" as-child>
          <RouterLink to="/orders">
            <ArrowLeft data-icon="inline-start" />
            {{ t('orders.detail.backToList') }}
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <Skeleton v-if="detailQuery.isPending.value" class="h-80 w-full rounded-xl" />

    <Alert v-else-if="detailQuery.isError.value" variant="destructive">
      <AlertTitle>{{ t('orders.detail.loadFailedTitle') }}</AlertTitle>
      <AlertDescription>
        {{ detailQuery.error.value?.message || t('orders.detail.loadFailedDesc') }}
      </AlertDescription>
    </Alert>

    <Card v-else-if="detailQuery.data.value">
      <CardHeader>
        <CardTitle>{{ t('orders.detail.cardTitle') }}</CardTitle>
        <CardDescription>{{ t('orders.detail.cardDesc') }}</CardDescription>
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
