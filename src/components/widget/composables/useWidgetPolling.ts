import { computed, onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { parsePollingIntervalMs } from '../utils'

export interface UseWidgetPollingOptions {
  interval?: MaybeRefOrGetter<number | string | null | undefined>
  onRefresh?: () => Promise<void> | void
  getRefresh?: () => (() => Promise<void> | void) | undefined
}

export function useWidgetPolling(options: UseWidgetPollingOptions) {
  const isPaused = shallowRef(false)
  const isRefreshing = shallowRef(false)
  const error = shallowRef<Error | null>(null)
  const lastUpdatedAt = shallowRef<Date | null>(null)

  const intervalMs = computed(() => parsePollingIntervalMs(toValue(options.interval)))
  const refreshFn = computed(() => (options.getRefresh ? options.getRefresh() : options.onRefresh))
  const isEnabled = computed(() => Boolean(intervalMs.value && refreshFn.value))

  let timerId: ReturnType<typeof setInterval> | null = null

  function clearTimer() {
    if (timerId !== null) {
      clearInterval(timerId)
      timerId = null
    }
  }

  async function triggerRefresh() {
    const refresh = refreshFn.value
    if (!refresh || isRefreshing.value) return
    isRefreshing.value = true
    error.value = null
    try {
      await refresh()
      lastUpdatedAt.value = new Date()
    } catch (err) {
      error.value = err instanceof Error ? err : new Error(String(err))
    } finally {
      isRefreshing.value = false
    }
  }

  function startTimer() {
    clearTimer()
    const ms = intervalMs.value
    if (!ms || isPaused.value || !refreshFn.value) return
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
      return
    }
    const ms = intervalMs.value
    if (ms && !isPaused.value && refreshFn.value) {
      const elapsed = lastUpdatedAt.value ? Date.now() - lastUpdatedAt.value.getTime() : Infinity
      if (elapsed >= ms) {
        void triggerRefresh()
      }
      startTimer()
    }
  }

  watch(
    [intervalMs, isPaused, () => Boolean(refreshFn.value)],
    ([ms, paused, hasRefresh], _prev, onCleanup) => {
      startTimer()
      if (typeof document !== 'undefined' && ms && !paused && hasRefresh) {
        document.addEventListener('visibilitychange', onVisibilityChange)
        onCleanup(() => {
          document.removeEventListener('visibilitychange', onVisibilityChange)
        })
      }
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    clearTimer()
  })

  return {
    isEnabled,
    intervalMs,
    isPaused,
    isRefreshing,
    error,
    lastUpdatedAt,
    togglePause,
    triggerRefresh,
  }
}

export type WidgetPollingHandle = ReturnType<typeof useWidgetPolling>
