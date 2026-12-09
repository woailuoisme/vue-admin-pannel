import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { moveArrayItem, reorderArrayItem } from '../sortable/sortable-utils'

export interface UseListFieldItemsOptions<T> {
  /** 当前列表快照（响应式来源） */
  items: MaybeRefOrGetter<readonly T[]>
  /** 提交新列表（写入 v-model 并触发 blur） */
  commit: (next: T[]) => void
  minItems?: MaybeRefOrGetter<number | undefined>
  maxItems?: MaybeRefOrGetter<number | undefined>
  reorderable?: MaybeRefOrGetter<boolean>
  disabled?: MaybeRefOrGetter<boolean>
  /** 删除前清理附属状态（如折叠缓存） */
  onRemove?: (item: T) => void
}

/**
 * Repeater / Builder 共用的列表编辑操作：增删克隆、上下移动、拖拽重排与边界约束。
 */
export function useListFieldItems<T>(options: UseListFieldItemsOptions<T>) {
  const isDisabled = () => Boolean(toValue(options.disabled))
  const snapshot = (): T[] => [...toValue(options.items)]

  const minItems = computed(() => toValue(options.minItems) ?? 0)
  const canAddItem = computed(() => {
    const maxItems = toValue(options.maxItems)
    return !isDisabled() && (maxItems === undefined || snapshot().length < maxItems)
  })

  function insertItem(item: T, atIndex?: number): boolean {
    if (!canAddItem.value) return false
    const next = snapshot()
    next.splice(atIndex ?? next.length, 0, item)
    options.commit(next)
    return true
  }

  function removeItem(index: number): boolean {
    if (isDisabled() || snapshot().length <= minItems.value) return false
    const current = snapshot()
    const target = current[index]
    if (target === undefined) return false
    options.onRemove?.(target)
    options.commit(current.filter((_, idx) => idx !== index))
    return true
  }

  function cloneItem(index: number, create: (item: T) => T | null): boolean {
    if (!canAddItem.value) return false
    const current = snapshot()
    const target = current[index]
    if (target === undefined) return false
    const clone = create(target)
    if (!clone) return false
    current.splice(index + 1, 0, clone)
    options.commit(current)
    return true
  }

  function moveItem(index: number, delta: -1 | 1): boolean {
    if (isDisabled()) return false
    const next = moveArrayItem(snapshot(), index, delta)
    if (!next) return false
    options.commit(next)
    return true
  }

  function reorderItems(fromIndex: number, toIndex: number): boolean {
    if (isDisabled() || !toValue(options.reorderable)) return false
    const next = reorderArrayItem(snapshot(), fromIndex, toIndex)
    if (!next) return false
    options.commit(next)
    return true
  }

  return { minItems, canAddItem, insertItem, removeItem, cloneItem, moveItem, reorderItems }
}
