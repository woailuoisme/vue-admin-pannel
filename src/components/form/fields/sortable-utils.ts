import type { DragDropProviderEmits } from '@dnd-kit/vue'
import { isSortable } from '@dnd-kit/vue/sortable'

export type SortableDragEndEvent = DragDropProviderEmits['dragEnd'][0]

/** 将数组中 fromIndex 的元素移动至 toIndex 位置并返回新数组 */
export function reorderArrayItem<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] | null {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return null
  }
  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  if (moved === undefined) return null
  next.splice(toIndex, 0, moved)
  return next
}

/** 生成与原数组等长并将指定元素上下相邻移位的新数组 */
export function moveArrayItem<T>(items: readonly T[], index: number, delta: -1 | 1): T[] | null {
  return reorderArrayItem(items, index, index + delta)
}

/** 从 @dnd-kit/vue 的 dragEnd 事件中读取有效重排起止索引 */
export function readSortableReorder(
  event: SortableDragEndEvent,
): { from: number; to: number } | null {
  if (event.canceled) return null
  const { source } = event.operation
  if (!source || !isSortable(source)) return null
  if (source.initialIndex === source.index) return null
  return { from: source.initialIndex, to: source.index }
}
