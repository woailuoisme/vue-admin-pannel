import { Trash2 } from '@lucide/vue'
import { i18n } from '@/locales'
import { Action } from './builders'

export interface DeleteActionOptions<TItem> {
  label?: () => string
  confirmTitle: () => string
  confirmDescription: (item: TItem) => string
  onDelete: (item: TItem) => Promise<void>
}

export interface BulkDeleteActionOptions {
  label: () => string
  onDeleteIds: (ids: readonly string[]) => Promise<unknown>
}

/**
 * 构建带二次确认弹窗的标准单条删除 Action（可供列表行菜单、详情页头按钮与预览抽屉复用）。
 */
export function createDeleteAction<TItem>(options: DeleteActionOptions<TItem>): Action<TItem> {
  return Action.make<TItem>('delete')
    .label(options.label ?? (() => i18n.global.t('actions.delete')))
    .icon(Trash2)
    .variant('destructive')
    .requiresConfirmation()
    .confirmTitle(options.confirmTitle)
    .confirmDescription(options.confirmDescription)
    .handler(options.onDelete)
}

/**
 * 构建带二次确认的标准批量删除 Action。
 */
export function createBulkDeleteAction(options: BulkDeleteActionOptions): Action<readonly string[]> {
  return Action.make<readonly string[]>('delete')
    .label(options.label)
    .icon(Trash2)
    .variant('destructive')
    .requiresConfirmation()
    .handler(async (ids) => {
      await options.onDeleteIds(ids)
    })
}
