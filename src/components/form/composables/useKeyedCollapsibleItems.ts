import { shallowRef, toRaw, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { moveArrayItem, reorderArrayItem } from '../sortable/sortable-utils'

export interface UseKeyedCollapsibleItemsOptions<T extends object = object> {
  keyPrefix: MaybeRefOrGetter<string>
  items?: MaybeRefOrGetter<readonly T[]>
  isCollapsible: () => boolean
  defaultCollapsed: () => boolean
}

/**
 * 为可重复/可排序的对象数组提供稳定渲染键（支持不可变表单更新）与折叠态跟踪。
 */
export function useKeyedCollapsibleItems<T extends object>(options: UseKeyedCollapsibleItemsOptions<T>) {
  const keys = new WeakMap<T, string>()
  const slotKeys: Array<string | undefined> = []
  const toggledSet = shallowRef<Set<string>>(new Set())
  let nextSeq = 0

  if (options.items) {
    watch(
      () => toValue(options.items!).length,
      (len) => {
        if (slotKeys.length > len) {
          slotKeys.length = len
        }
      },
    )
  }

  function getKey(item: T, index?: number): string {
    const raw = toRaw(item)
    const existing = keys.get(raw)
    if (existing) {
      if (index !== undefined) slotKeys[index] = existing
      return existing
    }
    if (index !== undefined && slotKeys[index]) {
      const slotKey = slotKeys[index]!
      keys.set(raw, slotKey)
      return slotKey
    }
    const generated = `${toValue(options.keyPrefix)}-${++nextSeq}`
    keys.set(raw, generated)
    if (index !== undefined) slotKeys[index] = generated
    return generated
  }

  function insertKey(index: number) {
    slotKeys.splice(index, 0, undefined)
  }

  function removeKey(index: number) {
    const [removed] = slotKeys.splice(index, 1)
    if (removed && toggledSet.value.has(removed)) {
      const next = new Set(toggledSet.value)
      next.delete(removed)
      toggledSet.value = next
    }
  }

  function moveKey(index: number, delta: -1 | 1) {
    const moved = moveArrayItem(slotKeys, index, delta)
    if (moved) slotKeys.splice(0, slotKeys.length, ...moved)
  }

  function reorderKeys(from: number, to: number) {
    const reordered = reorderArrayItem(slotKeys, from, to)
    if (reordered) slotKeys.splice(0, slotKeys.length, ...reordered)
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
    insertKey,
    removeKey,
    moveKey,
    reorderKeys,
    clearCollapseState,
    toggleCollapse,
    isCollapsed,
  }
}
