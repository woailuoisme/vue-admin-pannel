import { shallowRef } from 'vue'

export interface UseKeyedCollapsibleItemsOptions {
  keyPrefix: string
  isCollapsible: () => boolean
  defaultCollapsed: () => boolean
}

/**
 * 为可重复/可排序的对象数组提供基于 WeakMap 的稳定渲染键、折叠态跟踪与数组换位工具。
 */
export function useKeyedCollapsibleItems<T extends object>(
  options: UseKeyedCollapsibleItemsOptions,
) {
  const keys = new WeakMap<T, string>()
  const toggledSet = shallowRef<Set<string>>(new Set())
  let nextSeq = 0

  function getKey(item: T): string {
    const existing = keys.get(item)
    if (existing) return existing
    const generated = `${options.keyPrefix}-${++nextSeq}`
    keys.set(item, generated)
    return generated
  }

  function bindReplacementKey(prev: T, next: T): T {
    keys.set(next, getKey(prev))
    return next
  }

  function clearKey(item: T | undefined) {
    if (!item) return
    const key = getKey(item)
    if (toggledSet.value.has(key)) {
      const next = new Set(toggledSet.value)
      next.delete(key)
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
    clearKey,
    toggleCollapse,
    isCollapsed,
  }
}

/** 生成与原数组等长并交换指定相邻位置元素的新数组 */
export function moveArrayItem<T>(items: readonly T[], index: number, delta: -1 | 1): T[] | null {
  const targetIndex = index + delta
  if (targetIndex < 0 || targetIndex >= items.length) return null
  const next = [...items]
  const current = next[index]!
  next[index] = next[targetIndex]!
  next[targetIndex] = current
  return next
}
