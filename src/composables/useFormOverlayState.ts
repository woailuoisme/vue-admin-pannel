import { shallowRef } from 'vue'

export interface UseFormOverlayStateOptions<TItem> {
  canCreate?: () => boolean
  canEdit?: (item: TItem) => boolean
}

/**
 * 轻量弹窗表单状态控制器（管理打开态与当前编辑实体，避免业务视图重复编写开闭样板）
 */
export function useFormOverlayState<TItem>(options: UseFormOverlayStateOptions<TItem> = {}) {
  const open = shallowRef(false)
  const editing = shallowRef<TItem | null>(null)

  function openCreate() {
    if (options.canCreate && !options.canCreate()) return
    editing.value = null
    open.value = true
  }

  function openEdit(item: TItem) {
    if (options.canEdit && !options.canEdit(item)) return
    editing.value = item
    open.value = true
  }

  function close() {
    open.value = false
  }

  return {
    open,
    editing,
    openCreate,
    openEdit,
    close,
  }
}
