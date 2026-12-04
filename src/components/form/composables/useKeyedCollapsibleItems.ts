import { shallowRef, toRaw } from 'vue'

export interface UseKeyedCollapsibleItemsOptions {
  keyPrefix: string
  isCollapsible: () => boolean
  defaultCollapsed: () => boolean
}

/**
 * 为可重复/可排序的对象数组提供基于 WeakMap 的稳定渲染键与折叠态跟踪。
 */
export function useKeyedCollapsibleItems<T extends object>(options: UseKeyedCollapsibleItemsOptions) {
  const keys = new WeakMap<T, string>()
  const toggledSet = shallowRef<Set<string>>(new Set())
  let nextSeq = 0

  function getKey(item: T): string {
    const raw = toRaw(item)
    const existing = keys.get(raw)
    if (existing) return existing
    const generated = `${options.keyPrefix}-${++nextSeq}`
    keys.set(raw, generated)
    return generated
  }

  function bindReplacementKey(prev: T, next: T): T {
    keys.set(toRaw(next), getKey(prev))
    return next
  }

  function clearCollapseState(item: T | undefined) {
    if (!item) return
    const existingKey = keys.get(toRaw(item))
    if (existingKey && toggledSet.value.has(existingKey)) {
      const next = new Set(toggledSet.value)
      next.delete(existingKey)
      toggledSet.value = next
    }
  }

  function toggleCollapse(item: T) {
    const key = getKey(item)
    const next = new Set(toggledSet.value)
    if (next.has(key)) {
      next.delete(key)
    } else {
      next.add(key)
    }
    toggledSet.value = next
  }

  function isCollapsed(item: T): boolean {
    if (!options.isCollapsible()) return false
    const key = getKey(item)
    return options.defaultCollapsed() ? !toggledSet.value.has(key) : toggledSet.value.has(key)
  }

  return {
    getKey,
    bindReplacementKey,
    clearCollapseState,
    toggleCollapse,
    isCollapsed,
  }
}
