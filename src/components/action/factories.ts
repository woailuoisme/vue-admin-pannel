import { Trash2 } from '@lucide/vue'
import type { ActionDef, ActionTextOrFn } from './types'
import { m } from '@/paraglide/messages'

export function resolveActionValue<TContext, TResult>(
  input: ActionTextOrFn<TContext, TResult> | undefined,
  ctx: TContext,
): TResult | undefined {
  if (input === undefined) return undefined
  return typeof input === 'function' ? (input as (c: TContext) => TResult)(ctx) : input
}

export function defineAction<TContext = void>(config: ActionDef<TContext>): ActionDef<TContext> {
  return config
}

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
export function createDeleteAction<TItem>(options: DeleteActionOptions<TItem>): ActionDef<TItem> {
  return {
    key: 'delete',
    label: options.label ?? (() => m.actions_delete()),
    icon: Trash2,
    variant: 'destructive',
    requiresConfirmation: true,
    confirmTitle: options.confirmTitle,
    confirmDescription: options.confirmDescription,
    handler: (item) => options.onDelete(item),
  }
}

/**
 * 构建带二次确认的标准批量删除 Action。
 */
export function createBulkDeleteAction(options: BulkDeleteActionOptions): ActionDef<readonly string[]> {
  return {
    key: 'delete',
    label: options.label,
    icon: Trash2,
    variant: 'destructive',
    requiresConfirmation: true,
    handler: async (ids) => {
      await options.onDeleteIds(ids)
    },
  }
}
