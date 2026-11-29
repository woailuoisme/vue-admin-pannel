import type { Component, VNodeChild } from 'vue'
import type {
  GridColumnCount,
  LayoutColumnSpan,
  LayoutGridColumns,
  ResponsiveGridColumns,
} from '@/lib/layout-grid'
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

export interface FieldInlineAction<TValues extends FormValues = FormValues, TValue = unknown> {
  label?: string | (() => string)
  tooltip?: string | (() => string)
  icon?: Component
  disabled?: ReactiveOpt<boolean, TValues>
  onClick: (ctx: {
    value: TValue
    setValue: (next: TValue) => void
    values: TValues
    setFieldValue: (name: string, next: unknown) => void
  }) => void | Promise<void>
}

export interface FieldValueChangeContext<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> {
  value: TValue
  values: TValues
  setFieldValue: (name: string, next: unknown) => void
}

export type FormGridColumns = ResponsiveGridColumns
export type FormColumnCount = GridColumnCount
export type FormColumnSpan = LayoutColumnSpan
export type FormGridInput = LayoutGridColumns

export interface BaseFormNode<TValues extends FormValues = FormValues> {
  key?: string
  hidden?: ReactiveOpt<boolean, TValues>
  visible?: ReactiveOpt<boolean, TValues>
  hiddenOn?: FormOperation | readonly FormOperation[]
  visibleOn?: FormOperation | readonly FormOperation[]
  disabled?: ReactiveOpt<boolean, TValues>
  columnSpan?: LayoutColumnSpan
  /** 是否在提交载荷中包含该字段（设为 false 时提交前自动剔除） */
  dehydrated?: ReactiveOpt<boolean, TValues>
  /** 当节点变为隐藏态时是否重置并在提交时剔除 */
  clearOnHide?: boolean
}

export interface BaseFormField<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> extends BaseFormNode<TValues> {
  name: string
  label: string | (() => string)
  description?: string | (() => string)
  hint?: string | (() => string)
  required?: boolean
  inlineLabel?: boolean
  onValueChange?: (ctx: FieldValueChangeContext<TValues, TValue>) => void
  debounceMs?: number
}

export interface TextInputFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues, string> {
  kind: 'text'
  type?: 'text' | 'email' | 'password' | 'url' | 'number' | 'tel'
  placeholder?: string | (() => string)
  prefix?: string | Component
  suffix?: string | Component
  prefixAction?: FieldInlineAction<TValues, string>
  suffixAction?: FieldInlineAction<TValues, string>
  uppercase?: boolean
  autocomplete?: string
  maxLength?: number
  revealable?: boolean
  copyable?: boolean
  clearable?: boolean
  datalist?: readonly string[]
}

export interface TextareaFieldConfig<TValues extends FormValues = FormValues> extends BaseFormField<
  TValues,
  string
> {
  kind: 'textarea'
  placeholder?: string | (() => string)
  rows?: number
  maxRows?: number
  autosize?: boolean
  maxLength?: number
}

export interface SelectFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'select'
  options: ReactiveOpt<readonly (SelectOption | SelectOptionGroup)[], TValues>
  asyncOptions?: AsyncOptionsFetcher<TValues>
  placeholder?: string | (() => string)
  multiple?: boolean
  searchable?: boolean
  nullableLabel?: string | (() => string)
}

export interface ComboboxFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'combobox'
  options: ReactiveOpt<readonly SelectOption[], TValues>
  asyncOptions?: AsyncOptionsFetcher<TValues>
  placeholder?: string | (() => string)
  searchPlaceholder?: string | (() => string)
  emptyText?: string | (() => string)
  multiple?: boolean
  clearable?: boolean
}

export interface SwitchFieldConfig<TValues extends FormValues = FormValues> extends BaseFormField<
  TValues,
  boolean
> {
  kind: 'switch' | 'checkbox'
  inlineLabelText?: string | (() => string)
}

export interface CheckboxListFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues, string[]> {
  kind: 'checkbox-list'
  options: ReactiveOpt<readonly SelectOption[], TValues>
  asyncOptions?: AsyncOptionsFetcher<TValues>
  columns?: 1 | 2 | 3 | 4
  searchable?: boolean
  searchPlaceholder?: string | (() => string)
  bulkToggleable?: boolean
}

export interface RadioFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'radio'
  options: ReactiveOpt<readonly SelectOption[], TValues>
  asyncOptions?: AsyncOptionsFetcher<TValues>
  inline?: boolean
  columns?: 1 | 2 | 3 | 4
  cards?: boolean
  boolean?: boolean
  trueLabel?: string | (() => string)
  falseLabel?: string | (() => string)
}

export type ToggleButtonColor = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

export interface ToggleButtonsFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'toggle-buttons'
  options?: ReactiveOpt<readonly SelectOption[], TValues>
  asyncOptions?: AsyncOptionsFetcher<TValues>
  multiple?: boolean
  boolean?: boolean
  trueLabel?: string | (() => string)
  falseLabel?: string | (() => string)
  colors?: Record<string, ToggleButtonColor>
  hiddenButtonLabels?: boolean
}

export interface NumberFieldConfig<TValues extends FormValues = FormValues> extends BaseFormField<
  TValues,
  number
> {
  kind: 'number'
  min?: number
  max?: number
  step?: number
  stepper?: boolean
  integer?: boolean
  unit?: string
  placeholder?: string | (() => string)
}

export interface SliderFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'slider'
  min?: number
  max?: number
  step?: number
  range?: boolean
  unit?: string
  showValue?: boolean
}

export interface ColorPickerFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues, string> {
  kind: 'color'
  swatches?: readonly string[]
  clearable?: boolean
}

export interface TagsFieldConfig<TValues extends FormValues = FormValues> extends BaseFormField<
  TValues,
  string[]
> {
  kind: 'tags'
  placeholder?: string | (() => string)
  max?: number
  suggestions?: readonly string[]
}

export interface OtpFieldConfig<TValues extends FormValues = FormValues> extends BaseFormField<
  TValues,
  string
> {
  kind: 'otp'
  length?: number
  separatorAfter?: number
}

export interface DateRangeValue {
  start: string
  end: string
}

export interface DatePickerPreset {
  label: string | (() => string)
  value: () => string | DateRangeValue
}

export interface DatePickerFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'date'
  mode?: 'date' | 'datetime' | 'time' | 'range'
  placeholder?: string | (() => string)
  presets?: readonly DatePickerPreset[]
  clearable?: boolean
}

export interface KeyValueFieldConfig<TValues extends FormValues = FormValues> extends BaseFormField<
  TValues,
  Record<string, string>
> {
  kind: 'key-value'
  keyLabel?: string | (() => string)
  valueLabel?: string | (() => string)
  keyPlaceholder?: string | (() => string)
  valuePlaceholder?: string | (() => string)
  addLabel?: string | (() => string)
  editableKeys?: boolean
  editableValues?: boolean
  addable?: boolean
  deletable?: boolean
  reorderable?: boolean
}

export type RichEditorOutputFormat = 'html' | 'json' | 'markdown'

export interface FileUploadFieldConfig<TValues extends FormValues = FormValues>
  extends BaseFormField<TValues>, SharedFileUploadOptions {
  kind: 'file-upload'
  imagePreview?: boolean
  reorderable?: boolean
  valueMode?: 'object' | 'url'
  onUpload?: (file: File) => Promise<UploadedFileItem | string>
}

export interface MarkdownEditorFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues, string> {
  kind: 'markdown'
  placeholder?: string | (() => string)
  minHeightClass?: string
  maxLength?: number
  uploadEndpoint?: string
  defaultViewMode?: 'wysiwyg' | 'split' | 'source'
}

export interface RichEditorFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues> {
  kind: 'rich-editor'
  placeholder?: string | (() => string)
  minHeightClass?: string
  outputFormat?: RichEditorOutputFormat
  maxLength?: number
  uploadEndpoint?: string
  enableTables?: boolean
  enableBubbleMenu?: boolean
  enableFloatingMenu?: boolean
}

export interface CodeEditorFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormField<TValues, string> {
  kind: 'code'
  language?: string
  placeholder?: string | (() => string)
  lineNumbers?: boolean
  minHeightClass?: string
  copyable?: boolean
}

export interface RepeaterFieldConfig<
  TValues extends FormValues = FormValues,
  TItem extends FormValues = FormValues,
> extends BaseFormField<TValues, TItem[]> {
  kind: 'repeater'
  itemLabel?: string | ((index: number, item: TItem) => string)
  addLabel?: string | (() => string)
  minItems?: number
  maxItems?: number
  columns?: 1 | 2 | 3 | 4
  compact?: boolean
  reorderable?: boolean
  collapsible?: boolean
  collapsed?: boolean
  cloneable?: boolean
  distinct?: string
  defaultItem: () => TItem
  fields: readonly FormFieldConfig<FormValues>[]
}

export interface BuilderBlockConfig {
  type: string
  label: string | (() => string)
  icon?: Component
  maxItems?: number
  columns?: 1 | 2 | 3 | 4
  defaultData?: () => FormValues
  fields: readonly FormFieldConfig<FormValues>[]
}

export interface BuilderFieldValueItem {
  type: string
  data: FormValues
}

export interface BuilderFieldConfig<TValues extends FormValues = FormValues> extends BaseFormField<
  TValues,
  BuilderFieldValueItem[]
> {
  kind: 'builder'
  addLabel?: string | (() => string)
  minItems?: number
  maxItems?: number
  reorderable?: boolean
  collapsible?: boolean
  collapsed?: boolean
  cloneable?: boolean
  blocks: readonly BuilderBlockConfig[]
}

export interface HiddenFieldConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'hidden'
  name: string
  label?: string
}

export interface CustomFieldRenderContext<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> {
  value: TValue
  setValue: (next: TValue) => void
  values: TValues
  invalid: boolean
}

export interface CustomFieldConfig<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> extends BaseFormField<TValues, TValue> {
  kind: 'custom'
  render: (ctx: CustomFieldRenderContext<TValues, TValue>) => VNodeChild
}

export type FormFieldConfig<TValues extends FormValues = FormValues> =
  | TextInputFieldConfig<TValues>
  | TextareaFieldConfig<TValues>
  | SelectFieldConfig<TValues>
  | ComboboxFieldConfig<TValues>
  | SwitchFieldConfig<TValues>
  | CheckboxListFieldConfig<TValues>
  | RadioFieldConfig<TValues>
  | ToggleButtonsFieldConfig<TValues>
  | NumberFieldConfig<TValues>
  | SliderFieldConfig<TValues>
  | ColorPickerFieldConfig<TValues>
  | TagsFieldConfig<TValues>
  | OtpFieldConfig<TValues>
  | DatePickerFieldConfig<TValues>
  | KeyValueFieldConfig<TValues>
  | FileUploadFieldConfig<TValues>
  | MarkdownEditorFieldConfig<TValues>
  | RichEditorFieldConfig<TValues>
  | CodeEditorFieldConfig<TValues>
  | RepeaterFieldConfig<TValues>
  | BuilderFieldConfig<TValues>
  | HiddenFieldConfig<TValues>
  | CustomFieldConfig<TValues>

export interface FormGridConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'grid'
  columns?: LayoutGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormSectionConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'section'
  heading?: string | (() => string)
  description?: string | (() => string)
  icon?: Component
  collapsible?: boolean
  defaultOpen?: boolean
  compact?: boolean
  columns?: LayoutGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormFieldsetConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'fieldset'
  label: string | (() => string)
  columns?: LayoutGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormFlexConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'flex'
  from?: 'sm' | 'md' | 'lg'
  gap?: 'sm' | 'md' | 'lg'
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormCalloutConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'callout'
  title: string | (() => string)
  description?: string | (() => string)
  variant?: 'default' | 'destructive'
  icon?: Component
}

export interface FormTabItemConfig<TValues extends FormValues = FormValues> {
  key: string
  label: string | (() => string)
  badge?: string | (() => string)
  icon?: Component
  columns?: LayoutGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormTabsConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'tabs'
  tabs: readonly FormTabItemConfig<TValues>[]
}

export interface FormWizardStepConfig<TValues extends FormValues = FormValues> {
  key: string
  label: string | (() => string)
  description?: string | (() => string)
  validateFields?: readonly string[]
  columns?: LayoutGridColumns
  children: readonly FormSchemaNode<TValues>[]
}

export interface FormWizardConfig<
  TValues extends FormValues = FormValues,
> extends BaseFormNode<TValues> {
  kind: 'wizard'
  steps: readonly FormWizardStepConfig<TValues>[]
  submitLabel?: string | (() => string)
}

export type FormSchemaNode<TValues extends FormValues = FormValues> =
  | FormFieldConfig<TValues>
  | FormGridConfig<TValues>
  | FormSectionConfig<TValues>
  | FormFieldsetConfig<TValues>
  | FormFlexConfig<TValues>
  | FormCalloutConfig<TValues>
  | FormTabsConfig<TValues>
  | FormWizardConfig<TValues>

export interface FormNodeBuilderLike<TValues extends FormValues = FormValues> {
  toConfig: () => FormSchemaNode<TValues>
}

export interface FormFieldBuilderLike<TValues extends FormValues = FormValues> {
  toConfig: () => FormFieldConfig<TValues>
}

export type FormSchemaInput<TValues extends FormValues = FormValues> =
  | FormNodeBuilderLike<TValues>
  | FormSchemaNode<TValues>

export type FormFieldInput<TValues extends FormValues = FormValues> =
  | FormFieldBuilderLike<TValues>
  | FormFieldConfig<TValues>
