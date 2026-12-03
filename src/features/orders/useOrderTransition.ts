import { computed, shallowRef } from 'vue'
import { i18n } from '@/locales'
import type { CrudRecord, OptimisticPatchInput } from '@/composables/useCrudMutations'
import type { OrderDetail, OrderStatus, PatchOrderPayload } from './api'

type OrderTransitionFields = CrudRecord & {
  status: OrderStatus
  updatedAt: string
}

/**
 * Coordinates order status transitions with optimistic patching and concurrent-update tracking.
 */
export function useOrderTransition<TItem extends OrderTransitionFields>(
  optimisticPatch: (input: OptimisticPatchInput<TItem, PatchOrderPayload, OrderDetail>) => Promise<OrderDetail>,
) {
  const activeCount = shallowRef(0)
  const updating = computed(() => activeCount.value > 0)

  async function transition(id: string, nextStatus: OrderStatus) {
    activeCount.value += 1
    try {
      return await optimisticPatch({
        id,
        data: { status: nextStatus },
        successMessage: i18n.global.t('orders.messages.updated'),
        mapResultToItem: (detail) =>
          ({
            status: detail.status,
            updatedAt: detail.updatedAt,
          }) as Partial<TItem>,
      })
    } finally {
      activeCount.value -= 1
    }
  }

  return {
    updating,
    transition,
  }
}
