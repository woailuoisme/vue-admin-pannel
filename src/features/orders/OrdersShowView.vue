<script setup lang="ts">
import { computed, watch } from 'vue'
import { ArrowLeft, Trash2 } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { RouterLink } from 'vue-router'
import { navigateSafely, tryUseRouter } from '@/router/navigation'
import { notify } from '@/components/notification'
import { ActionModalHost, createDeleteAction, provideActionRunner, useActionRunner } from '@/components/action'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import { PageHeader } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useCrudMutations } from '@/composables/useCrudMutations'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { usePermissions } from '@/composables/usePermissions'
import { overviewKeys } from '@/features/overview/api'
import { deleteOrder, ordersKeys, ordersQueries, patchOrder, type OrderDetail, type PatchOrderPayload } from './api'
import OrderDetailBody from './OrderDetailBody.vue'
import { useOrderTransition } from './useOrderTransition'
import { m } from '@/paraglide/messages'

const { id } = defineProps<{
  id: string
}>()

const router = tryUseRouter()
const { can } = usePermissions()

const detailQuery = useQuery(ordersQueries.detail(() => id))

const showSkeleton = useDelayedLoading(() => detailQuery.isPending.value && !detailQuery.data.value, {
  delayMs: 150,
  minDurationMs: 250,
})

const record = computed(() => detailQuery.data.value)
const canEdit = computed(() => Boolean(record.value && can('edit', 'orders', record.value)))
const canDelete = computed(() => Boolean(record.value && can('delete', 'orders', record.value)))

const mutations = useCrudMutations<OrderDetail, never, PatchOrderPayload>({
  keys: ordersKeys,
  updateFn: patchOrder,
  deleteFn: deleteOrder,
  extraInvalidateKeys: [overviewKeys.all],
  messages: () => ({
    updated: m.orders_messages_updated(),
    deleted: m.orders_messages_deleted(),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<OrderDetail>())
const { updating: transitioningStatus, transition: handleTransition } = useOrderTransition(mutations.optimisticPatch)

const deleteAction = createDeleteAction<OrderDetail>({
  label: () => m.actions_delete(),
  confirmTitle: () => m.orders_delete_title(),
  confirmDescription: (item) => m.orders_delete_desc({ orderNo: item.orderNo }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    if (router) {
      await navigateSafely(router, '/orders', notify.error, m.actions_operation_failed())
    }
  },
})

watch(
  () => id,
  () => {
    actionRunner.reset()
  },
)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader
      :title="m.orders_detail_page_title({ orderNo: record?.orderNo ?? id })"
      :description="m.orders_detail_page_desc()"
    >
      <template #actions>
        <Button
          v-if="canDelete && record"
          type="button"
          variant="destructive"
          @click="actionRunner.trigger(deleteAction, record)"
        >
          <Trash2 data-icon="inline-start" />
          {{ m.actions_delete() }}
        </Button>
        <Button variant="outline" as-child>
          <RouterLink to="/orders">
            <ArrowLeft data-icon="inline-start" />
            {{ m.orders_detail_back_to_list() }}
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <Card v-if="showSkeleton">
      <CardContent>
        <DetailSkeleton with-map :rows="4" />
      </CardContent>
    </Card>

    <ErrorAlert
      v-else-if="detailQuery.isError.value"
      :title="m.orders_detail_load_failed_title()"
      :description="detailQuery.error.value?.message || m.orders_detail_load_failed_desc()"
      @retry="detailQuery.refetch()"
    />

    <Card v-else-if="record">
      <CardHeader>
        <CardTitle>{{ m.orders_detail_card_title() }}</CardTitle>
        <CardDescription>{{ m.orders_detail_card_desc() }}</CardDescription>
      </CardHeader>
      <CardContent>
        <OrderDetailBody
          :record="record"
          :can-edit="canEdit"
          :updating="transitioningStatus"
          :on-transition="handleTransition"
        />
      </CardContent>
    </Card>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
