import { compact } from 'es-toolkit/array'
import type {
  BaseFormNode,
  BuilderFieldConfig,
  CheckboxListFieldConfig,
  CodeEditorFieldConfig,
  ColorPickerFieldConfig,
  ComboboxFieldConfig,
  CustomFieldConfig,
  DatePickerFieldConfig,
  FileUploadFieldConfig,
  FormCalloutConfig,
  FormFieldsetConfig,
  FormFlexConfig,
  FormGridColumns,
  FormGridConfig,
  FormOperation,
  FormSchemaNode,
  FormSectionConfig,
  FormTabsConfig,
  FormValues,
  FormWizardConfig,
  HiddenFieldConfig,
  KeyValueFieldConfig,
  MarkdownEditorFieldConfig,
  NumberFieldConfig,
  RadioFieldConfig,
  ReactiveOpt,
  RepeaterFieldConfig,
  RichEditorFieldConfig,
  SelectFieldConfig,
  SliderFieldConfig,
  SwitchFieldConfig,
  TagsFieldConfig,
  TextareaFieldConfig,
  TextInputFieldConfig,
  ToggleButtonsFieldConfig,
} from './types'

export function resolveLabel(value: string | (() => string) | undefined): string {
  if (!value) return ''
  return typeof value === 'function' ? value() : value
}

export function resolveReactiveOpt<T, TValues extends FormValues = FormValues>(
  opt: ReactiveOpt<T, TValues>,
  values: TValues,
): T {
  return typeof opt === 'function' ? (opt as (v: TValues) => T)(values) : opt
}

function matchesOperation(
  rule: FormOperation | readonly FormOperation[] | undefined,
  operation: FormOperation,
): boolean {
  if (!rule) return false
  return Array.isArray(rule) ? rule.includes(operation) : rule === operation
}

export function isFormNodeVisible<TValues extends FormValues = FormValues>(
  node: BaseFormNode<TValues>,
  values: TValues,
  operation: FormOperation = 'create',
): boolean {
  if (node.hiddenOn && matchesOperation(node.hiddenOn, operation)) return false
  if (node.visibleOn && !matchesOperation(node.visibleOn, operation)) return false
  if (node.hidden !== undefined && resolveReactiveOpt(node.hidden, values)) return false
  if (node.visible !== undefined && !resolveReactiveOpt(node.visible, values)) return false
  return true
}

const DEFAULT_COLS_MAP: Record<1 | 2 | 3 | 4, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
}

function breakpointColClass(prefix: string, val?: 1 | 2 | 3 | 4): string {
  if (!val) return ''
  return prefix ? `${prefix}:grid-cols-${val}` : `grid-cols-${val}`
}

export function resolveGridColumnsClass(columns?: 1 | 2 | 3 | 4 | FormGridColumns): string {
  if (!columns) return 'grid-cols-1'
  if (typeof columns === 'number') return DEFAULT_COLS_MAP[columns]
  return compact([
    breakpointColClass('', columns.default ?? 1),
    breakpointColClass('sm', columns.sm),
    breakpointColClass('md', columns.md),
    breakpointColClass('lg', columns.lg),
    breakpointColClass('xl', columns.xl),
  ]).join(' ')
}

export function resolveSpanClass(span?: 1 | 2 | 3 | 4 | 'full'): string {
  switch (span) {
    case 'full':
      return 'col-span-full'
    case 2:
      return 'sm:col-span-2'
    case 3:
      return 'lg:col-span-3'
    case 4:
      return 'lg:col-span-4'
    default:
      return ''
  }
}

export function textInput<TValues extends FormValues = FormValues>(
  config: Omit<TextInputFieldConfig<TValues>, 'kind'>,
): TextInputFieldConfig<TValues> {
  return { kind: 'text', ...config }
}

export function textarea<TValues extends FormValues = FormValues>(
  config: Omit<TextareaFieldConfig<TValues>, 'kind'>,
): TextareaFieldConfig<TValues> {
  return { kind: 'textarea', ...config }
}

export function selectField<TValues extends FormValues = FormValues>(
  config: Omit<SelectFieldConfig<TValues>, 'kind'>,
): SelectFieldConfig<TValues> {
  return { kind: 'select', ...config }
}

export function combobox<TValues extends FormValues = FormValues>(
  config: Omit<ComboboxFieldConfig<TValues>, 'kind'>,
): ComboboxFieldConfig<TValues> {
  return { kind: 'combobox', ...config }
}

export function toggle<TValues extends FormValues = FormValues>(
  config: Omit<SwitchFieldConfig<TValues>, 'kind'>,
): SwitchFieldConfig<TValues> {
  return { kind: 'switch', ...config }
}

export function checkboxField<TValues extends FormValues = FormValues>(
  config: Omit<SwitchFieldConfig<TValues>, 'kind'>,
): SwitchFieldConfig<TValues> {
  return { kind: 'checkbox', ...config }
}

export function checkboxList<TValues extends FormValues = FormValues>(
  config: Omit<CheckboxListFieldConfig<TValues>, 'kind'>,
): CheckboxListFieldConfig<TValues> {
  return { kind: 'checkbox-list', ...config }
}

export function radioField<TValues extends FormValues = FormValues>(
  config: Omit<RadioFieldConfig<TValues>, 'kind'>,
): RadioFieldConfig<TValues> {
  return { kind: 'radio', ...config }
}

export function toggleButtons<TValues extends FormValues = FormValues>(
  config: Omit<ToggleButtonsFieldConfig<TValues>, 'kind'>,
): ToggleButtonsFieldConfig<TValues> {
  return { kind: 'toggle-buttons', ...config }
}

export function numberInput<TValues extends FormValues = FormValues>(
  config: Omit<NumberFieldConfig<TValues>, 'kind'>,
): NumberFieldConfig<TValues> {
  return { kind: 'number', ...config }
}

export function sliderField<TValues extends FormValues = FormValues>(
  config: Omit<SliderFieldConfig<TValues>, 'kind'>,
): SliderFieldConfig<TValues> {
  return { kind: 'slider', ...config }
}

export function colorPicker<TValues extends FormValues = FormValues>(
  config: Omit<ColorPickerFieldConfig<TValues>, 'kind'>,
): ColorPickerFieldConfig<TValues> {
  return { kind: 'color', ...config }
}

export function tagsInput<TValues extends FormValues = FormValues>(
  config: Omit<TagsFieldConfig<TValues>, 'kind'>,
): TagsFieldConfig<TValues> {
  return { kind: 'tags', ...config }
}

export function datePicker<TValues extends FormValues = FormValues>(
  config: Omit<DatePickerFieldConfig<TValues>, 'kind'>,
): DatePickerFieldConfig<TValues> {
  return { kind: 'date', ...config }
}

export function keyValueField<TValues extends FormValues = FormValues>(
  config: Omit<KeyValueFieldConfig<TValues>, 'kind'>,
): KeyValueFieldConfig<TValues> {
  return { kind: 'key-value', ...config }
}

export function fileUpload<TValues extends FormValues = FormValues>(
  config: Omit<FileUploadFieldConfig<TValues>, 'kind'>,
): FileUploadFieldConfig<TValues> {
  return { kind: 'file-upload', ...config }
}

export function markdownEditor<TValues extends FormValues = FormValues>(
  config: Omit<MarkdownEditorFieldConfig<TValues>, 'kind'>,
): MarkdownEditorFieldConfig<TValues> {
  return { kind: 'markdown', ...config }
}

export function richEditor<TValues extends FormValues = FormValues>(
  config: Omit<RichEditorFieldConfig<TValues>, 'kind'>,
): RichEditorFieldConfig<TValues> {
  return { kind: 'rich-editor', ...config }
}

export function codeEditor<TValues extends FormValues = FormValues>(
  config: Omit<CodeEditorFieldConfig<TValues>, 'kind'>,
): CodeEditorFieldConfig<TValues> {
  return { kind: 'code', ...config }
}

export function repeater<TValues extends FormValues = FormValues>(
  config: Omit<RepeaterFieldConfig<TValues>, 'kind'>,
): RepeaterFieldConfig<TValues> {
  return { kind: 'repeater', ...config }
}

export function builderField<TValues extends FormValues = FormValues>(
  config: Omit<BuilderFieldConfig<TValues>, 'kind'>,
): BuilderFieldConfig<TValues> {
  return { kind: 'builder', ...config }
}

export function hiddenField<TValues extends FormValues = FormValues>(
  config: Omit<HiddenFieldConfig<TValues>, 'kind'>,
): HiddenFieldConfig<TValues> {
  return { kind: 'hidden', ...config }
}

export function customField<TValues extends FormValues = FormValues>(
  config: Omit<CustomFieldConfig<TValues>, 'kind'>,
): CustomFieldConfig<TValues> {
  return { kind: 'custom', ...config }
}

export function formGrid<TValues extends FormValues = FormValues>(
  config: Omit<FormGridConfig<TValues>, 'kind'>,
): FormGridConfig<TValues> {
  return { kind: 'grid', ...config }
}

export function formSection<TValues extends FormValues = FormValues>(
  config: Omit<FormSectionConfig<TValues>, 'kind'>,
): FormSectionConfig<TValues> {
  return { kind: 'section', ...config }
}

export function formFieldset<TValues extends FormValues = FormValues>(
  config: Omit<FormFieldsetConfig<TValues>, 'kind'>,
): FormFieldsetConfig<TValues> {
  return { kind: 'fieldset', ...config }
}

export function formFlex<TValues extends FormValues = FormValues>(
  config: Omit<FormFlexConfig<TValues>, 'kind'>,
): FormFlexConfig<TValues> {
  return { kind: 'flex', ...config }
}

export function formCallout<TValues extends FormValues = FormValues>(
  config: Omit<FormCalloutConfig<TValues>, 'kind'>,
): FormCalloutConfig<TValues> {
  return { kind: 'callout', ...config }
}

export function formTabs<TValues extends FormValues = FormValues>(
  config: Omit<FormTabsConfig<TValues>, 'kind'>,
): FormTabsConfig<TValues> {
  return { kind: 'tabs', ...config }
}

export function formWizard<TValues extends FormValues = FormValues>(
  config: Omit<FormWizardConfig<TValues>, 'kind'>,
): FormWizardConfig<TValues> {
  return { kind: 'wizard', ...config }
}

export function collectFieldNames<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaNode<TValues>[],
): string[] {
  const names: string[] = []
  for (const node of nodes) {
    if (
      node.kind === 'grid' ||
      node.kind === 'section' ||
      node.kind === 'fieldset' ||
      node.kind === 'flex'
    ) {
      names.push(...collectFieldNames(node.children))
    } else if (node.kind === 'tabs') {
      for (const tab of node.tabs) {
        names.push(...collectFieldNames(tab.children))
      }
    } else if (node.kind === 'wizard') {
      for (const step of node.steps) {
        names.push(...collectFieldNames(step.children))
      }
    } else if (node.kind !== 'callout') {
      names.push(node.name)
    }
  }
  return names
}
