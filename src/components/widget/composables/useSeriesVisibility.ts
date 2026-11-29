import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'

export function useSeriesVisibility(allKeys: MaybeRefOrGetter<readonly string[]>) {
  const hiddenKeys = shallowRef<Set<string>>(new Set())
  const hoveredKey = shallowRef<string | null>(null)

  watch(
    () => toValue(allKeys),
    (nextKeys) => {
      const allowed = new Set(nextKeys)
      const filtered = new Set([...hiddenKeys.value].filter((k) => allowed.has(k)))
      if (filtered.size !== hiddenKeys.value.size) {
        hiddenKeys.value = filtered
      }
    },
  )

  const visibleKeys = computed(() => toValue(allKeys).filter((key) => !hiddenKeys.value.has(key)))

  function isHidden(key: string): boolean {
    return hiddenKeys.value.has(key)
  }

  function toggleKey(key: string) {
    const next = new Set(hiddenKeys.value)
    if (next.has(key)) {
      next.delete(key)
    } else {
      next.add(key)
    }
    hiddenKeys.value = next
  }

  function setHovered(key: string | null) {
    hoveredKey.value = key
  }

  function resetVisibility() {
    hiddenKeys.value = new Set()
    hoveredKey.value = null
  }

  return {
    hiddenKeys,
    hoveredKey,
    visibleKeys,
    isHidden,
    toggleKey,
    setHovered,
    resetVisibility,
  }
}
