import {
  onScopeDispose,
  shallowReadonly,
  shallowRef,
  toValue,
  watch,
  type MaybeRefOrGetter,
  type ShallowRef,
} from 'vue'

export interface UseDelayedLoadingOptions {
  /** 请求耗时未超过该阈值时不显示骨架屏，避免快速缓存闪烁（默认 150ms） */
  delayMs?: number
  /** 一旦展示骨架屏，最少维持的时长（默认 250ms） */
  minDurationMs?: number
}

/** 防闪烁延迟加载组合式：避免快请求出现一闪而过的 Skeleton 抖动 */
export function useDelayedLoading(
  isLoading: MaybeRefOrGetter<boolean>,
  options: UseDelayedLoadingOptions = {},
): Readonly<ShallowRef<boolean>> {
  const delayMs = options.delayMs ?? 150
  const minDurationMs = options.minDurationMs ?? 250

  const showSkeleton = shallowRef(false)
  let delayTimer: ReturnType<typeof setTimeout> | null = null
  let minHoldTimer: ReturnType<typeof setTimeout> | null = null
  let shownAt = 0

  function clearDelayTimer() {
    if (delayTimer !== null) {
      clearTimeout(delayTimer)
      delayTimer = null
    }
  }

  function clearMinHoldTimer() {
    if (minHoldTimer !== null) {
      clearTimeout(minHoldTimer)
      minHoldTimer = null
    }
  }

  watch(
    () => Boolean(toValue(isLoading)),
    (loading) => {
      if (loading) {
        clearMinHoldTimer()
        if (showSkeleton.value || delayTimer !== null) return
        if (delayMs <= 0) {
          shownAt = Date.now()
          showSkeleton.value = true
          return
        }
        delayTimer = setTimeout(() => {
          delayTimer = null
          shownAt = Date.now()
          showSkeleton.value = true
        }, delayMs)
        return
      }

      clearDelayTimer()
      if (!showSkeleton.value) return

      const elapsed = Date.now() - shownAt
      const remaining = Math.max(0, minDurationMs - elapsed)
      if (remaining === 0) {
        showSkeleton.value = false
        return
      }

      clearMinHoldTimer()
      minHoldTimer = setTimeout(() => {
        minHoldTimer = null
        if (!toValue(isLoading)) {
          showSkeleton.value = false
        }
      }, remaining)
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    clearDelayTimer()
    clearMinHoldTimer()
  })

  return shallowReadonly(showSkeleton)
}
