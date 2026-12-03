<script setup lang="ts">
import { computed, watch } from 'vue'
import { ArrowLeft, Trash2 } from '@lucide/vue'
import { useQuery } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { ActionModalHost, createDeleteAction, provideActionRunner, useActionRunner } from '@/components/action'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import PageHeader from '@/components/PageHeader.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useCrudMutations } from '@/composables/useCrudMutations'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { usePermissions } from '@/composables/usePermissions'
import { overviewKeys } from '@/features/overview/keys'
import { deleteOrder, ordersKeys, ordersQueries, patchOrder, type OrderDetail, type PatchOrderPayload } from './api'
import OrderDetailBody from './OrderDetailBody.vue'
import { useOrderTransition } from './useOrderTransition'

const { id } = defineProps<{
  id: string
}>()

const { t } = useI18n()
const router = useRouter()
const { can } = usePermissions()

const detailQuery = useQuery(computed(() => ordersQueries.detail(id)))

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
    updated: t('orders.messages.updated'),
    deleted: t('orders.messages.deleted'),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<OrderDetail>())
const { updating: transitioningStatus, transition: handleTransition } = useOrderTransition(mutations.optimisticPatch)

const deleteAction = createDeleteAction<OrderDetail>({
  label: () => t('actions.delete'),
  confirmTitle: () => t('orders.deleteTitle'),
  confirmDescription: (item) => t('orders.deleteDesc', { orderNo: item.orderNo }),
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    await router.push('/orders')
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
      :title="t('orders.detail.pageTitle', { orderNo: record?.orderNo ?? id })"
      :description="t('orders.detail.pageDesc')"
    >
      <template #actions>
        <Button
          v-if="canDelete && record"
          type="button"
          variant="destructive"
          @click="actionRunner.trigger(deleteAction, record)"
        >
          <Trash2 data-icon="inline-start" />
          {{ t('actions.delete') }}
        </Button>
        <Button variant="outline" as-child>
          <RouterLink to="/orders">
            <ArrowLeft data-icon="inline-start" />
            {{ t('orders.detail.backToList') }}
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <Card v-if="showSkeleton">
      <CardContent class="pt-6">
        <DetailSkeleton with-map :rows="4" />
      </CardContent>
    </Card>

    <ErrorAlert
      v-else-if="detailQuery.isError.value"
      :title="t('orders.detail.loadFailedTitle')"
      :description="detailQuery.error.value?.message || t('orders.detail.loadFailedDesc')"
      @retry="detailQuery.refetch()"
    />

    <Card v-else-if="record">
      <CardHeader>
        <CardTitle>{{ t('orders.detail.cardTitle') }}</CardTitle>
        <CardDescription>{{ t('orders.detail.cardDesc') }}</CardDescription>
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
