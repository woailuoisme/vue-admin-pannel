<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { ExternalLink } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import OrderDetailContent from './OrderDetailContent.vue'
import { ordersApi, type OrderStatus } from './api'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  orderId: string | null
  updating?: boolean
  onTransition: (id: string, status: OrderStatus) => Promise<void>
}>()

const { t } = useI18n()

const detailQuery = useQuery({
  queryKey: computed(() => ['orders', 'detail', props.orderId] as const),
  queryFn: ({ signal }) => ordersApi.get(props.orderId!, signal),
  enabled: computed(() => Boolean(open.value && props.orderId)),
})
</script>

<template>
  <Sheet v-model:open="open">
    <SheetContent class="sm:max-w-xl overflow-y-auto">
      <SheetHeader>
        <SheetTitle>{{ t('orders.preview.title') }}</SheetTitle>
        <SheetDescription>{{ t('orders.preview.description') }}</SheetDescription>
      </SheetHeader>

      <div class="flex-1 px-4 pb-4">
        <Skeleton v-if="detailQuery.isPending.value" class="h-64 w-full" />
        <OrderDetailContent
          v-else-if="detailQuery.data.value"
          :order="detailQuery.data.value"
          :updating="updating"
          @transition="(nextStatus) => orderId && onTransition(orderId, nextStatus)"
        />
      </div>

      <SheetFooter v-if="orderId">
        <Button variant="outline" as-child @click="open = false">
          <RouterLink :to="`/orders/${orderId}`">
            <ExternalLink data-icon="inline-start" />
            {{ t('orders.preview.openDetail') }}
          </RouterLink>
        </Button>
      </SheetFooter>
    </SheetContent>
  </Sheet>
</template>
