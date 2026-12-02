/** 判断元素是否为可编辑控件（避免全局单键快捷键抢夺输入焦点） */
export function isEditableElement(target: Element | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )
}

/** 检测是否存在打开中的浮层（菜单、下拉选项、气泡、确认框或多层弹窗） */
export function hasOpenFloatingOverlay(options: { allowSingleDialog?: boolean } = {}): boolean {
  if (typeof document === 'undefined') return false
  if (document.querySelector('[role="alertdialog"], [role="menu"], [role="listbox"]')) {
    return true
  }
  if (document.querySelector('[data-slot="popover-content"][data-state="open"]')) {
    return true
  }
  const dialogCount = document.querySelectorAll('[role="dialog"]').length
  return options.allowSingleDialog ? dialogCount > 1 : dialogCount > 0
}
