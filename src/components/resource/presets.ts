import { toValue, type Component, type MaybeRefOrGetter } from 'vue'
import { ExternalLink, Eye, Pencil, Plus, Trash2 } from '@lucide/vue'
import { Action } from '@/components/action'
import type { TableEmptyStateConfig } from '@/components/table'
import { i18n } from '@/locales'
import type { AnyResourceDefinition, ResourceListHelpers, ResourceRecord, ResourceTranslateFn } from './types'

export interface ResourceDeleteActionOptions<TItem extends ResourceRecord> {
  resource: MaybeRefOrGetter<Pick<AnyResourceDefinition, 'deleteConfirm'>>
  t?: ResourceTranslateFn
  onDelete: (item: TItem) => Promise<void>
}

/**
 * 构建资源通用的删除确认 Action（供列表行操作、详情页头按钮及删除弹窗复用）。
 */
export function createResourceDeleteAction<TItem extends ResourceRecord>(
  options: ResourceDeleteActionOptions<TItem>,
): Action<TItem> {
  const translate: ResourceTranslateFn = options.t ?? ((key) => i18n.global.t(key))
  return Action.make<TItem>('delete')
    .label(() => translate('actions.delete'))
    .icon(Trash2)
    .variant('destructive')
    .requiresConfirmation()
    .confirmTitle(() => toValue(options.resource).deleteConfirm?.title() ?? translate('actions.delete'))
    .confirmDescription((item) => toValue(options.resource).deleteConfirm?.description(item) ?? item.id)
    .handler(options.onDelete)
}

/** 标准表格行「编辑」操作（自动检查 edit 权限并打开编辑弹窗） */
export function resourceEditAction<TItem extends ResourceRecord, TPatch extends object = Partial<TItem>>(
  helpers: ResourceListHelpers<TItem, TPatch>,
): Action<TItem> {
  return Action.make<TItem>('edit')
    .label(() => i18n.global.t('actions.edit'))
    .icon(Pencil)
    .visible((row) => helpers.can('edit', row))
    .handler((item) => helpers.openEdit(item))
}

/** 标准表格行「删除」操作（分组收拢为危险操作并自动触发确认弹窗） */
export function resourceDeleteAction<TItem extends ResourceRecord, TPatch extends object = Partial<TItem>>(
  helpers: ResourceListHelpers<TItem, TPatch>,
): Action<TItem> {
  return Action.make<TItem>('delete')
    .label(() => i18n.global.t('actions.delete'))
    .icon(Trash2)
    .grouped()
    .variant('destructive')
    .visible((row) => helpers.can('delete', row))
    .handler((item) => helpers.confirmDelete(item))
}

/** 标准表格行「快速预览」操作 */
export function resourcePreviewAction<TItem extends ResourceRecord, TPatch extends object = Partial<TItem>>(
  helpers: ResourceListHelpers<TItem, TPatch>,
  label?: () => string,
): Action<TItem> {
  return Action.make<TItem>('preview')
    .label(label ?? (() => i18n.global.t('actions.view')))
    .icon(Eye)
    .handler((item) => helpers.openPreview(item.id))
}

/** 标准表格行「跳转详情页」操作 */
export function resourceViewAction<TItem extends ResourceRecord>(
  to: (item: TItem) => string,
  options?: { grouped?: boolean; label?: () => string },
): Action<TItem> {
  const action = Action.make<TItem>('detail')
    .label(options?.label ?? (() => i18n.global.t('actions.view')))
    .icon(ExternalLink)
    .to(to)
  return options?.grouped ? action.grouped() : action
}

export interface ResourceBulkPatchActionOptions<TPatch extends object> {
  label: () => string
  icon?: Component
  patch: TPatch | ((id: string) => TPatch)
  requiresConfirmation?: boolean
}

/** 资源绑定的批量局部更新 Action 预设 */
export function resourceBulkPatchAction<TItem extends ResourceRecord, TPatch extends object = Partial<TItem>>(
  key: string,
  helpers: ResourceListHelpers<TItem, TPatch>,
  options: ResourceBulkPatchActionOptions<TPatch>,
): Action<readonly string[]> {
  const action = Action.make<readonly string[]>(key).label(options.label)
  if (options.icon) {
    action.icon(options.icon)
  }
  if (options.requiresConfirmation) {
    action.requiresConfirmation()
  }
  return action.handler(async (ids) => {
    await helpers.bulkUpdate(key, ids, options.patch)
  })
}

/** 资源绑定的批量删除 Action 预设 */
export function resourceBulkDeleteAction<TItem extends ResourceRecord, TPatch extends object = Partial<TItem>>(
  helpers: ResourceListHelpers<TItem, TPatch>,
  label: () => string,
): Action<readonly string[]> {
  return Action.make<readonly string[]>('delete')
    .label(label)
    .icon(Trash2)
    .variant('destructive')
    .requiresConfirmation()
    .handler(async (ids) => {
      await helpers.bulkDelete(ids)
    })
}

/** 列表空状态「新建」按钮预设（自动联动 create 权限） */
export function resourceCreateEmptyState<TItem extends ResourceRecord, TPatch extends object = Partial<TItem>>(
  helpers: ResourceListHelpers<TItem, TPatch>,
  label: string,
): TableEmptyStateConfig {
  return {
    actions: helpers.can('create')
      ? [
          {
            key: 'create',
            label,
            icon: Plus,
            onClick: helpers.openCreate,
          },
        ]
      : [],
  }
}
