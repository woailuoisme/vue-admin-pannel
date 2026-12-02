import type { Component } from 'vue'
import type { ButtonVariants } from '@/components/ui/button'
import type { FormValues } from '@/components/form'
import type { ActionConfig, ActionModalConfig } from './types'

export type ActionTextOrFn<TContext, TResult = string> = TResult | ((ctx: TContext) => TResult)

export function resolveActionValue<TContext, TResult>(
  input: TResult | ((ctx: TContext) => TResult) | undefined,
  ctx: TContext,
): TResult | undefined {
  if (input === undefined) return undefined
  return typeof input === 'function' ? (input as (c: TContext) => TResult)(ctx) : input
}

/**
 * Filament 风格单模式动作构建器，统一驱动页面按钮、下拉菜单、详情动作、表格行动作与批量操作。
 */
export class Action<TContext = void> {
  private readonly config: ActionConfig<TContext>

  constructor(key: string) {
    this.config = {
      key,
      label: key,
    }
  }

  static make<TContext = void>(key: string): Action<TContext> {
    return new Action<TContext>(key)
  }

  label(value: ActionTextOrFn<TContext, string>): this {
    this.config.label = value
    return this
  }

  icon(component: Component): this {
    this.config.icon = component
    return this
  }

  resolveIcon(fn: (ctx: TContext) => Component | undefined): this {
    this.config.resolveIcon = fn
    return this
  }

  variant(variant: ButtonVariants['variant']): this {
    this.config.variant = variant
    return this
  }

  size(size: ButtonVariants['size']): this {
    this.config.size = size
    return this
  }

  tooltip(text: ActionTextOrFn<TContext, string>): this {
    this.config.tooltip = text
    return this
  }

  badge(value: ActionTextOrFn<TContext, string | undefined>): this {
    this.config.badge = value
    return this
  }

  visible(predicate: boolean | ((ctx: TContext) => boolean)): this {
    this.config.visible = predicate
    return this
  }

  disabled(predicate: boolean | ((ctx: TContext) => boolean) = true): this {
    this.config.disabled = predicate
    return this
  }

  grouped(enabled = true): this {
    this.config.grouped = enabled
    return this
  }

  to(target: string | ((ctx: TContext) => string | undefined)): this {
    this.config.to = target
    return this
  }

  requiresConfirmation(enabled: boolean | ((ctx: TContext) => boolean) = true): this {
    this.config.requiresConfirmation = enabled
    return this
  }

  confirmTitle(title: ActionTextOrFn<TContext, string>): this {
    this.config.confirmTitle = title
    return this
  }

  confirmDescription(description: ActionTextOrFn<TContext, string>): this {
    this.config.confirmDescription = description
    return this
  }

  confirmLabel(label: ActionTextOrFn<TContext, string>): this {
    this.config.confirmLabel = label
    return this
  }

  modal(config: ActionModalConfig<TContext>): this {
    this.config.modal = config
    return this
  }

  handler(fn: (ctx: TContext, formValues?: FormValues) => Promise<void> | void): this {
    this.config.handler = fn
    return this
  }

  /** 输出编译后的标准不可变动作配置对象 */
  toConfig(): ActionConfig<TContext> {
    return Object.freeze({ ...this.config })
  }
}
