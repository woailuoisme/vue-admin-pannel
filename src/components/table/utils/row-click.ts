import type { Router } from 'vue-router'
import { navigateSafely } from '@/router/navigation'
import type { DataTableContext } from '../context'

const INTERACTIVE_SELECTOR = 'a,button,input,select,[role=checkbox],[role=switch],[role=menuitem]'

/**
 * 统一处理 DataTable 表格行与 Grid 卡片的点击激活逻辑，忽略内部交互控件点击。
 */
export function handleTableRowActivation(
  event: MouseEvent,
  original: Record<string, unknown>,
  ctx: Pick<DataTableContext<Record<string, unknown>>, 'onRowClick' | 'recordUrl'>,
  router: Router | null,
) {
  const target = event.target as HTMLElement | null
  if (target?.closest(INTERACTIVE_SELECTOR)) {
    return
  }
  if (ctx.onRowClick) {
    ctx.onRowClick(original)
    return
  }
  const url = ctx.recordUrl?.(original)
  if (url && router) {
    void navigateSafely(router, url)
  }
}
