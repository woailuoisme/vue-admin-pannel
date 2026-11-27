import type { Component } from 'vue'
import type { z } from 'zod'
import type { ButtonVariants } from '@/components/ui/button'
import type { FormSchemaNode, FormValues } from '@/components/form'
import type { OverlayOptions } from '@/components/overlay'

export interface ActionModalConfig<TContext = void> extends OverlayOptions {
  title: string | ((ctx: TContext) => string)
  description?: string | ((ctx: TContext) => string)
  submitLabel?: string | ((ctx: TContext) => string)
  /** @deprecated 请优先使用 presentation: 'sheet'，保留以向后兼容 */
  slideOver?: boolean
  schema: readonly FormSchemaNode[]
  validationSchema?: z.ZodType<unknown>
  defaultValues?: (ctx: TContext) => FormValues
}

export interface ActionConfig<TContext = void> {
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
  handler?: (ctx: TContext, formValues?: FormValues) => Promise<void> | void
}
