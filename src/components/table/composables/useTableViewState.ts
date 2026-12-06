import { computed, inject } from 'vue'
import { routerKey } from 'vue-router'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { useDataTableContext } from '../context'
import { handleTableRowActivation } from '../utils/row-click'

/**
 * 复用列表/网格视图共有的查询状态、延迟骨架屏与行激活逻辑。
 */
export function useTableViewState() {
  const ctx = useDataTableContext()
  const router = inject(routerKey, null)

  const loading = computed(() => ctx.list.query.isPending.value)
  const showLoadingSkeleton = useDelayedLoading(loading, { delayMs: 150, minDurationMs: 250 })
  const fetching = computed(() => ctx.list.query.isFetching.value)
  const isError = computed(() => ctx.list.query.isError.value)
  const errorMessage = computed(() => {
    const err = ctx.list.query.error.value
    return err instanceof Error ? err.message : undefined
  })
  const isClickable = computed(() => Boolean(ctx.onRowClick || ctx.recordUrl))

  function activateRow(event: MouseEvent, original: Record<string, unknown>) {
    handleTableRowActivation(event, original, ctx, router)
  }

  return {
    ctx,
    loading,
    showLoadingSkeleton,
    fetching,
    isError,
    errorMessage,
    isClickable,
    activateRow,
  }
}
