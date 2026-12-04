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

  function insertItem(item: T, atIndex?: number): void {
    if (!canAddItem.value) return
    const next = snapshot()
    next.splice(atIndex ?? next.length, 0, item)
    options.commit(next)
  }

  function removeItem(index: number): void {
    if (isDisabled() || snapshot().length <= minItems.value) return
    const current = snapshot()
    const target = current[index]
    if (target !== undefined) options.onRemove?.(target)
    options.commit(current.filter((_, idx) => idx !== index))
  }

  function cloneItem(index: number, create: (item: T) => T | null): void {
    if (!canAddItem.value) return
    const current = snapshot()
    const target = current[index]
    if (target === undefined) return
    const clone = create(target)
    if (!clone) return
    current.splice(index + 1, 0, clone)
    options.commit(current)
  }

  function moveItem(index: number, delta: -1 | 1): void {
    if (isDisabled()) return
    const next = moveArrayItem(snapshot(), index, delta)
    if (next) options.commit(next)
  }

  function reorderItems(fromIndex: number, toIndex: number): void {
    if (isDisabled() || !toValue(options.reorderable)) return
    const next = reorderArrayItem(snapshot(), fromIndex, toIndex)
    if (next) options.commit(next)
  }

  return { minItems, canAddItem, insertItem, removeItem, cloneItem, moveItem, reorderItems }
}
