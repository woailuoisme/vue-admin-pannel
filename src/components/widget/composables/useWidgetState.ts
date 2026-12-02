import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { useWidgetPolling } from './useWidgetPolling'

export interface UseWidgetStateOptions {
  loading: MaybeRefOrGetter<boolean>
  error?: MaybeRefOrGetter<string | Error | null | undefined>
  pollingInterval?: MaybeRefOrGetter<number | string | null | undefined>
  onRefresh?: () => Promise<void> | void
  getRefresh?: () => (() => Promise<void> | void) | undefined
  onRetry?: () => void
}

/**
 * 统一管理 Widget 异步状态编排：自动轮询、防闪烁骨架屏延时及错误/重试归一。
 */
export function useWidgetState(options: UseWidgetStateOptions) {
  const polling = useWidgetPolling({
    interval: options.pollingInterval,
    onRefresh: options.onRefresh,
    getRefresh: options.getRefresh,
  })

  const showSkeleton = useDelayedLoading(options.loading, { delayMs: 150, minDurationMs: 250 })
  const activeError = computed(() => {
    const ext = toValue(options.error)
    return ext ?? polling.error.value
  })
  const errorMessage = computed(() => {
    const err = activeError.value
    if (!err) return ''
    return err instanceof Error ? err.message : err
  })

  function handleRetry() {
    const refresh = options.getRefresh ? options.getRefresh() : options.onRefresh
    if (refresh) {
      void polling.triggerRefresh()
    }
    options.onRetry?.()
  }

  return {
    polling,
    showSkeleton,
    activeError,
    errorMessage,
    handleRetry,
  }
}
