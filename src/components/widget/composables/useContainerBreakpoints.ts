import { computed, onScopeDispose, shallowRef, watch, type Ref } from 'vue'

export function useContainerBreakpoints(targetRef: Ref<HTMLElement | null>) {
  const containerWidth = shallowRef(640)

  let observer: ResizeObserver | null = null

  function cleanup() {
    if (observer) {
      observer.disconnect()
      observer = null
    }
  }

  watch(
    targetRef,
    (el) => {
      cleanup()
      if (!el) return
      const rectWidth = el.getBoundingClientRect?.().width
      if (typeof rectWidth === 'number' && rectWidth > 0) {
        containerWidth.value = rectWidth
      }
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver((entries) => {
          const entry = entries[0]
          const nextW = entry?.contentRect?.width
          if (typeof nextW === 'number' && nextW > 0) {
            containerWidth.value = nextW
          }
        })
        observer.observe(el)
      }
    },
    { immediate: true },
  )

  onScopeDispose(cleanup)

  const isCompact = computed(() => containerWidth.value < 420)

  const maxXTicks = computed(() => {
    const w = containerWidth.value
    if (w < 340) return 4
    if (w < 520) return 6
    if (w < 760) return 8
    return 12
  })

  function shouldShowTick(index: number, totalCount: number): boolean {
    if (totalCount <= 1 || totalCount <= maxXTicks.value) return true
    const step = Math.ceil(totalCount / maxXTicks.value)
    return index === 0 || index === totalCount - 1 || index % step === 0
  }

  return {
    containerWidth,
    isCompact,
    maxXTicks,
    shouldShowTick,
  }
}
