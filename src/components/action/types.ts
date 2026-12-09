import type { Component } from 'vue'
import type { ButtonVariants } from '@/components/ui/button'
import type { OverlayOptions } from '@/components/overlay'

export type ActionTextOrFn<TContext, TResult = string> = TResult | ((ctx: TContext) => TResult)

export interface ActionModalConfig<TContext = void> extends OverlayOptions {
  title: string | ((ctx: TContext) => string)
  description?: string | ((ctx: TContext) => string)
  component?: Component
  props?: (ctx: TContext) => Record<string, unknown>
}

export interface ActionDef<TContext = void> {
  key: string
  label: string | ((ctx: TContext) => string)
  icon?: Component
  resolveIcon?: (ctx: TContext) => Component | undefined
  variant?: ButtonVariants['variant']
  size?: ButtonVariants['size']
  tooltip?: string | ((ctx: TContext) => string)
  badge?: string | ((ctx: TContext) => string | undefined)
  visible?: boolean | ((ctx: TContext) => boolean)
  disabled?: boolean | ((ctx: TContext) => boolean)
  grouped?: boolean
  to?: string | ((ctx: TContext) => string | undefined)
  requiresConfirmation?: boolean | ((ctx: TContext) => boolean)
  confirmTitle?: string | ((ctx: TContext) => string)
  confirmDescription?: string | ((ctx: TContext) => string)
  confirmLabel?: string | ((ctx: TContext) => string)
  modal?: ActionModalConfig<TContext>
  handler?: (ctx: TContext, payload?: unknown) => Promise<void> | void
}
