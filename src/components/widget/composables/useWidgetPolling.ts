import { computed, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { parsePollingIntervalMs } from '../utils'

export interface UseWidgetPollingOptions {
  interval?: MaybeRefOrGetter<number | string | null | undefined>
  onRefresh?: () => Promise<void> | void
}

export function useWidgetPolling(options: UseWidgetPollingOptions) {
  const isPaused = shallowRef(false)
  const isRefreshing = shallowRef(false)
  const lastUpdatedAt = shallowRef<Date | null>(null)

  const intervalMs = computed(() => parsePollingIntervalMs(toValue(options.interval)))
  const isEnabled = computed(() => Boolean(intervalMs.value && options.onRefresh))

  let timerId: ReturnType<typeof setInterval> | null = null

  function clearTimer() {
    if (timerId !== null) {
      clearInterval(timerId)
      timerId = null
    }
  }

  async function triggerRefresh() {
    if (!options.onRefresh || isRefreshing.value) return
    isRefreshing.value = true
    try {
      await options.onRefresh()
      lastUpdatedAt.value = new Date()
    } catch {
      // Preserve interval polling resilience when refresh rejects
    } finally {
      isRefreshing.value = false
    }
  }

  function startTimer() {
    clearTimer()
    const ms = intervalMs.value
    if (!ms || isPaused.value || !options.onRefresh) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    timerId = setInterval(() => {
      void triggerRefresh()
    }, ms)
  }

  function togglePause() {
    isPaused.value = !isPaused.value
  }

  function onVisibilityChange() {
    if (typeof document === 'undefined') return
    if (document.visibilityState === 'hidden') {
      clearTimer()
    } else {
      startTimer()
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  watch(
    [intervalMs, isPaused],
    () => {
      startTimer()
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    clearTimer()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  return {
    isEnabled,
    intervalMs,
    isPaused,
    isRefreshing,
    lastUpdatedAt,
    togglePause,
    triggerRefresh,
  }
}
