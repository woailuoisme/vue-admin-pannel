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
  private cachedSnapshot: ActionConfig<TContext> | null = null

  constructor(key: string) {
    this.config = {
      key,
      label: key,
    }
  }

  static make<TContext = void>(key: string): Action<TContext> {
    return new Action<TContext>(key)
  }

  private mutate<K extends keyof ActionConfig<TContext>>(prop: K, value: ActionConfig<TContext>[K]): this {
    this.config[prop] = value
    this.cachedSnapshot = null
    return this
  }

  label(value: ActionTextOrFn<TContext, string>): this {
    return this.mutate('label', value)
  }

  icon(component: Component): this {
    return this.mutate('icon', component)
  }

  resolveIcon(fn: (ctx: TContext) => Component | undefined): this {
    return this.mutate('resolveIcon', fn)
  }

  variant(variant: ButtonVariants['variant']): this {
    return this.mutate('variant', variant)
  }

  size(size: ButtonVariants['size']): this {
    return this.mutate('size', size)
  }

  tooltip(text: ActionTextOrFn<TContext, string>): this {
    return this.mutate('tooltip', text)
  }

  badge(value: ActionTextOrFn<TContext, string | undefined>): this {
    return this.mutate('badge', value)
  }

  visible(predicate: boolean | ((ctx: TContext) => boolean)): this {
    return this.mutate('visible', predicate)
  }

  disabled(predicate: boolean | ((ctx: TContext) => boolean) = true): this {
    return this.mutate('disabled', predicate)
  }

  grouped(enabled = true): this {
    return this.mutate('grouped', enabled)
  }

  to(target: string | ((ctx: TContext) => string | undefined)): this {
    return this.mutate('to', target)
  }

  requiresConfirmation(enabled: boolean | ((ctx: TContext) => boolean) = true): this {
    return this.mutate('requiresConfirmation', enabled)
  }

  confirmTitle(title: ActionTextOrFn<TContext, string>): this {
    return this.mutate('confirmTitle', title)
  }

  confirmDescription(description: ActionTextOrFn<TContext, string>): this {
    return this.mutate('confirmDescription', description)
  }

  confirmLabel(label: ActionTextOrFn<TContext, string>): this {
    return this.mutate('confirmLabel', label)
  }

  modal(config: ActionModalConfig<TContext>): this {
    return this.mutate('modal', config)
  }

  handler(fn: (ctx: TContext, formValues?: FormValues) => Promise<void> | void): this {
    return this.mutate('handler', fn)
  }

  /** 输出编译后的标准不可变动作配置对象（结果缓存至下一次 setter 变更） */
  toConfig(): ActionConfig<TContext> {
    if (!this.cachedSnapshot) {
      this.cachedSnapshot = Object.freeze({ ...this.config })
    }
    return this.cachedSnapshot
  }
}
