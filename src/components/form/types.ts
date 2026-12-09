import type { Component } from 'vue'
import type { EnumButtonColor } from '@/lib/enum-catalog'
import type { SharedFileUploadOptions, UploadedFileItem } from '@/lib/upload-types'

export type { SharedFileUploadOptions, UploadedFileItem }

export type FormValues = Record<string, unknown>

export type FormOperation = 'create' | 'edit' | 'view'

export type FormValidateMode = 'blur' | 'change' | 'submit'

export type ReactiveOpt<T, TValues extends FormValues = FormValues> = T | ((values: TValues) => T)

export interface SelectOption {
  label: string
  value: string
  description?: string
  icon?: Component
  disabled?: boolean
}

export interface SelectOptionGroup {
  label: string
  options: readonly SelectOption[]
}

export type AsyncOptionsFetcher<TValues extends FormValues = FormValues> = (
  query: string,
  values: TValues,
  signal?: AbortSignal,
) => Promise<readonly SelectOption[]>

export type ToggleButtonColor = EnumButtonColor

export interface DateRangeValue {
  start: string
  end: string
}

export interface DatePickerPreset {
  label: string | (() => string)
  value: () => string | DateRangeValue
}

export type RichEditorOutputFormat = 'html' | 'json' | 'markdown'

export interface FileUploadControlConfig extends SharedFileUploadOptions {
  imagePreview?: boolean
  reorderable?: boolean
  valueMode?: 'object' | 'url'
  onUpload?: (file: File) => Promise<UploadedFileItem | string>
}

export interface FormWizardStep {
  key: string
  label: string
  description?: string
  validateFields?: readonly string[]
  disabled?: boolean
}

export interface FormBlockDef {
  type: string
  label: string
  icon?: Component
  maxItems?: number
  defaultData?: () => FormValues
}

export interface FormBlockItem {
  type: string
  data: FormValues
}
