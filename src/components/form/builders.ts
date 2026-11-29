import type { Component, VNodeChild } from 'vue'
import type { DeepKeyOf } from '@/lib/path'
import type { UploadedFileItem } from '@/lib/upload-types'
import { resolveFormFields, resolveFormNodes } from './schema-utils'
import type {
  AsyncOptionsFetcher,
  BaseFormField,
  BaseFormNode,
  BuilderBlockConfig,
  BuilderFieldConfig,
  BuilderFieldValueItem,
  CheckboxListFieldConfig,
  CodeEditorFieldConfig,
  ColorPickerFieldConfig,
  ComboboxFieldConfig,
  CustomFieldConfig,
  CustomFieldRenderContext,
  DatePickerFieldConfig,
  DatePickerPreset,
  FieldInlineAction,
  FieldValueChangeContext,
  FileUploadFieldConfig,
  FormCalloutConfig,
  FormColumnSpan,
  FormFieldBuilderLike,
  FormFieldConfig,
  FormFieldInput,
  FormFieldsetConfig,
  FormFlexConfig,
  FormGridConfig,
  FormGridInput,
  FormNodeBuilderLike,
  FormOperation,
  FormSchemaInput,
  FormSchemaNode,
  FormSectionConfig,
  FormTabItemConfig,
  FormTabsConfig,
  FormValues,
  FormWizardConfig,
  FormWizardStepConfig,
  HiddenFieldConfig,
  KeyValueFieldConfig,
  MarkdownEditorFieldConfig,
  NumberFieldConfig,
  OtpFieldConfig,
  RadioFieldConfig,
  ReactiveOpt,
  RepeaterFieldConfig,
  RichEditorFieldConfig,
  RichEditorOutputFormat,
  SelectFieldConfig,
  SelectOption,
  SelectOptionGroup,
  SliderFieldConfig,
  SwitchFieldConfig,
  TagsFieldConfig,
  TextareaFieldConfig,
  TextInputFieldConfig,
  ToggleButtonColor,
  ToggleButtonsFieldConfig,
} from './types'

type LabelLike = string | (() => string)

abstract class BaseFormNodeBuilder<
  TValues extends FormValues,
  TConfig extends BaseFormNode<TValues>,
> implements FormNodeBuilderLike<TValues> {
  protected readonly config: TConfig

  protected constructor(initial: TConfig) {
    this.config = initial
  }

  key(value: string): this {
    this.config.key = value
    return this
  }

  hidden(predicate: ReactiveOpt<boolean, TValues>): this {
    this.config.hidden = predicate
    return this
  }

  visible(predicate: ReactiveOpt<boolean, TValues>): this {
    this.config.visible = predicate
    return this
  }

  hiddenOn(operation: FormOperation | readonly FormOperation[]): this {
    this.config.hiddenOn = operation
    return this
  }

  visibleOn(operation: FormOperation | readonly FormOperation[]): this {
    this.config.visibleOn = operation
    return this
  }

  disabled(predicate: ReactiveOpt<boolean, TValues> = true): this {
    this.config.disabled = predicate
    return this
  }

  columnSpan(span: FormColumnSpan): this {
    this.config.columnSpan = span
    return this
  }

  colSpan(span: FormColumnSpan): this {
    this.config.columnSpan = span
    return this
  }

  dehydrated(enabled: ReactiveOpt<boolean, TValues> = true): this {
    this.config.dehydrated = enabled
    return this
  }

  clearOnHide(enabled = true): this {
    this.config.clearOnHide = enabled
    return this
  }

  abstract toConfig(): FormSchemaNode<TValues>
}

abstract class BaseFormFieldBuilder<
  TValues extends FormValues,
  TConfig extends BaseFormField<TValues, TValue>,
  TValue = unknown,
>
  extends BaseFormNodeBuilder<TValues, TConfig>
  implements FormFieldBuilderLike<TValues>
{
  label(value: LabelLike): this {
    this.config.label = value
    return this
  }

  description(value: LabelLike): this {
    this.config.description = value
    return this
  }

  hint(value: LabelLike): this {
    this.config.hint = value
    return this
  }

  required(enabled = true): this {
    this.config.required = enabled
    return this
  }

  inlineLabel(enabled = true): this {
    this.config.inlineLabel = enabled
    return this
  }

  onValueChange(handler: (ctx: FieldValueChangeContext<TValues, TValue>) => void): this {
    this.config.onValueChange = handler
    return this
  }

  debounce(ms: number): this {
    this.config.debounceMs = ms
    return this
  }

  override toConfig(): FormFieldConfig<TValues> {
    return this.config as unknown as FormFieldConfig<TValues>
  }
}

export class TextInput<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  TextInputFieldConfig<TValues>,
  string
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): TextInput<TValues> {
    return new TextInput<TValues>({ kind: 'text', name, label: name })
  }

  type(inputType: NonNullable<TextInputFieldConfig<TValues>['type']>): this {
    this.config.type = inputType
    return this
  }

  email(): this {
    this.config.type = 'email'
    return this
  }

  password(revealable = true): this {
    this.config.type = 'password'
    this.config.revealable = revealable
    return this
  }

  url(): this {
    this.config.type = 'url'
    return this
  }

  tel(): this {
    this.config.type = 'tel'
    return this
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  prefix(addon: string | Component): this {
    this.config.prefix = addon
    return this
  }

  suffix(addon: string | Component): this {
    this.config.suffix = addon
    return this
  }

  prefixAction(action?: FieldInlineAction<TValues, string>): this {
    this.config.prefixAction = action
    return this
  }

  suffixAction(action?: FieldInlineAction<TValues, string>): this {
    this.config.suffixAction = action
    return this
  }

  uppercase(enabled = true): this {
    this.config.uppercase = enabled
    return this
  }

  autocomplete(value: string): this {
    this.config.autocomplete = value
    return this
  }

  maxLength(len: number): this {
    this.config.maxLength = len
    return this
  }

  revealable(enabled = true): this {
    this.config.revealable = enabled
    return this
  }

  copyable(enabled = true): this {
    this.config.copyable = enabled
    return this
  }

  clearable(enabled = true): this {
    this.config.clearable = enabled
    return this
  }

  datalist(items: readonly string[]): this {
    this.config.datalist = items
    return this
  }
}

export class TextareaInput<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  TextareaFieldConfig<TValues>,
  string
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): TextareaInput<TValues> {
    return new TextareaInput<TValues>({ kind: 'textarea', name, label: name })
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  rows(count: number): this {
    this.config.rows = count
    return this
  }

  maxRows(count: number): this {
    this.config.maxRows = count
    return this
  }

  autosize(enabled = true): this {
    this.config.autosize = enabled
    return this
  }

  maxLength(len: number): this {
    this.config.maxLength = len
    return this
  }
}

export class NumberInput<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  NumberFieldConfig<TValues>,
  number
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): NumberInput<TValues> {
    return new NumberInput<TValues>({ kind: 'number', name, label: name })
  }

  min(value: number): this {
    this.config.min = value
    return this
  }

  max(value: number): this {
    this.config.max = value
    return this
  }

  step(value: number): this {
    this.config.step = value
    return this
  }

  stepper(enabled = true): this {
    this.config.stepper = enabled
    return this
  }

  integer(enabled = true): this {
    this.config.integer = enabled
    if (enabled && this.config.step === undefined) {
      this.config.step = 1
    }
    return this
  }

  unit(text: string): this {
    this.config.unit = text
    return this
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }
}

export class SelectField<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> extends BaseFormFieldBuilder<TValues, SelectFieldConfig<TValues>, TValue> {
  static make<TValues extends FormValues = FormValues, TValue = unknown>(
    name: DeepKeyOf<TValues>,
  ): SelectField<TValues, TValue> {
    return new SelectField<TValues, TValue>({
      kind: 'select',
      name,
      label: name,
      options: [],
    })
  }

  options(source: ReactiveOpt<readonly (SelectOption | SelectOptionGroup)[], TValues>): this {
    this.config.options = source
    return this
  }

  asyncOptions(fetcher: AsyncOptionsFetcher<TValues>): this {
    this.config.asyncOptions = fetcher
    return this
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  multiple(enabled = true): this {
    this.config.multiple = enabled
    return this
  }

  searchable(enabled = true): this {
    this.config.searchable = enabled
    return this
  }

  nullableLabel(text: LabelLike): this {
    this.config.nullableLabel = text
    return this
  }
}

export class ComboboxField<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> extends BaseFormFieldBuilder<TValues, ComboboxFieldConfig<TValues>, TValue> {
  static make<TValues extends FormValues = FormValues, TValue = unknown>(
    name: DeepKeyOf<TValues>,
  ): ComboboxField<TValues, TValue> {
    return new ComboboxField<TValues, TValue>({
      kind: 'combobox',
      name,
      label: name,
      options: [],
    })
  }

  options(source: ReactiveOpt<readonly SelectOption[], TValues>): this {
    this.config.options = source
    return this
  }

  asyncOptions(fetcher: AsyncOptionsFetcher<TValues>): this {
    this.config.asyncOptions = fetcher
    return this
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  searchPlaceholder(text: LabelLike): this {
    this.config.searchPlaceholder = text
    return this
  }

  emptyText(text: LabelLike): this {
    this.config.emptyText = text
    return this
  }

  multiple(enabled = true): this {
    this.config.multiple = enabled
    return this
  }

  clearable(enabled = true): this {
    this.config.clearable = enabled
    return this
  }
}

export class RadioField<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> extends BaseFormFieldBuilder<TValues, RadioFieldConfig<TValues>, TValue> {
  static make<TValues extends FormValues = FormValues, TValue = unknown>(
    name: DeepKeyOf<TValues>,
  ): RadioField<TValues, TValue> {
    return new RadioField<TValues, TValue>({
      kind: 'radio',
      name,
      label: name,
      options: [],
    })
  }

  options(source: ReactiveOpt<readonly SelectOption[], TValues>): this {
    this.config.options = source
    return this
  }

  asyncOptions(fetcher: AsyncOptionsFetcher<TValues>): this {
    this.config.asyncOptions = fetcher
    return this
  }

  inline(enabled = true): this {
    this.config.inline = enabled
    return this
  }

  columns(cols: 1 | 2 | 3 | 4): this {
    this.config.columns = cols
    return this
  }

  cards(enabled = true): this {
    this.config.cards = enabled
    return this
  }

  boolean(enabled = true): this {
    this.config.boolean = enabled
    return this
  }

  trueLabel(text: LabelLike): this {
    this.config.trueLabel = text
    return this
  }

  falseLabel(text: LabelLike): this {
    this.config.falseLabel = text
    return this
  }
}

export class ToggleButtonsField<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> extends BaseFormFieldBuilder<TValues, ToggleButtonsFieldConfig<TValues>, TValue> {
  static make<TValues extends FormValues = FormValues, TValue = unknown>(
    name: DeepKeyOf<TValues>,
  ): ToggleButtonsField<TValues, TValue> {
    return new ToggleButtonsField<TValues, TValue>({
      kind: 'toggle-buttons',
      name,
      label: name,
    })
  }

  options(source: ReactiveOpt<readonly SelectOption[], TValues>): this {
    this.config.options = source
    return this
  }

  asyncOptions(fetcher: AsyncOptionsFetcher<TValues>): this {
    this.config.asyncOptions = fetcher
    return this
  }

  multiple(enabled = true): this {
    this.config.multiple = enabled
    return this
  }

  boolean(enabled = true): this {
    this.config.boolean = enabled
    return this
  }

  trueLabel(text: LabelLike): this {
    this.config.trueLabel = text
    return this
  }

  falseLabel(text: LabelLike): this {
    this.config.falseLabel = text
    return this
  }

  colors(map: Record<string, ToggleButtonColor>): this {
    this.config.colors = map
    return this
  }

  hiddenButtonLabels(enabled = true): this {
    this.config.hiddenButtonLabels = enabled
    return this
  }
}

export class ToggleField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  SwitchFieldConfig<TValues>,
  boolean
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): ToggleField<TValues> {
    return new ToggleField<TValues>({ kind: 'switch', name, label: name })
  }

  inlineLabelText(text: LabelLike): this {
    this.config.inlineLabelText = text
    return this
  }
}

export class CheckboxField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  SwitchFieldConfig<TValues>,
  boolean
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): CheckboxField<TValues> {
    return new CheckboxField<TValues>({ kind: 'checkbox', name, label: name })
  }

  inlineLabelText(text: LabelLike): this {
    this.config.inlineLabelText = text
    return this
  }
}

export class CheckboxListField<
  TValues extends FormValues = FormValues,
> extends BaseFormFieldBuilder<TValues, CheckboxListFieldConfig<TValues>, string[]> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): CheckboxListField<TValues> {
    return new CheckboxListField<TValues>({
      kind: 'checkbox-list',
      name,
      label: name,
      options: [],
    })
  }

  options(source: ReactiveOpt<readonly SelectOption[], TValues>): this {
    this.config.options = source
    return this
  }

  asyncOptions(fetcher: AsyncOptionsFetcher<TValues>): this {
    this.config.asyncOptions = fetcher
    return this
  }

  columns(cols: 1 | 2 | 3 | 4): this {
    this.config.columns = cols
    return this
  }

  searchable(enabled = true): this {
    this.config.searchable = enabled
    return this
  }

  searchPlaceholder(text: LabelLike): this {
    this.config.searchPlaceholder = text
    return this
  }

  bulkToggleable(enabled = true): this {
    this.config.bulkToggleable = enabled
    return this
  }
}

export class SliderField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  SliderFieldConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): SliderField<TValues> {
    return new SliderField<TValues>({ kind: 'slider', name, label: name })
  }

  min(value: number): this {
    this.config.min = value
    return this
  }

  max(value: number): this {
    this.config.max = value
    return this
  }

  step(value: number): this {
    this.config.step = value
    return this
  }

  range(enabled = true): this {
    this.config.range = enabled
    return this
  }

  unit(value: string): this {
    this.config.unit = value
    return this
  }

  showValue(enabled = true): this {
    this.config.showValue = enabled
    return this
  }
}

export class DatePickerField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  DatePickerFieldConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): DatePickerField<TValues> {
    return new DatePickerField<TValues>({ kind: 'date', name, label: name })
  }

  mode(value: NonNullable<DatePickerFieldConfig<TValues>['mode']>): this {
    this.config.mode = value
    return this
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  presets(list: readonly DatePickerPreset[]): this {
    this.config.presets = list
    return this
  }

  clearable(enabled = true): this {
    this.config.clearable = enabled
    return this
  }
}

export class ColorPickerField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  ColorPickerFieldConfig<TValues>,
  string
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): ColorPickerField<TValues> {
    return new ColorPickerField<TValues>({ kind: 'color', name, label: name })
  }

  swatches(colors: readonly string[]): this {
    this.config.swatches = colors
    return this
  }

  clearable(enabled = true): this {
    this.config.clearable = enabled
    return this
  }
}

export class TagsField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  TagsFieldConfig<TValues>,
  string[]
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): TagsField<TValues> {
    return new TagsField<TValues>({ kind: 'tags', name, label: name })
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  max(count: number): this {
    this.config.max = count
    return this
  }

  suggestions(items: readonly string[]): this {
    this.config.suggestions = items
    return this
  }
}

export class OtpInputField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  OtpFieldConfig<TValues>,
  string
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): OtpInputField<TValues> {
    return new OtpInputField<TValues>({ kind: 'otp', name, label: name, length: 6 })
  }

  length(count: number): this {
    this.config.length = count
    return this
  }

  separatorAfter(index: number): this {
    this.config.separatorAfter = index
    return this
  }
}

export class CodeField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  CodeEditorFieldConfig<TValues>,
  string
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): CodeField<TValues> {
    return new CodeField<TValues>({ kind: 'code', name, label: name })
  }

  language(lang: string): this {
    this.config.language = lang
    return this
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  lineNumbers(enabled = true): this {
    this.config.lineNumbers = enabled
    return this
  }

  minHeightClass(cls: string): this {
    this.config.minHeightClass = cls
    return this
  }

  copyable(enabled = true): this {
    this.config.copyable = enabled
    return this
  }

  override toConfig(): CodeEditorFieldConfig<TValues> {
    return this.config
  }
}

export class RichEditorField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  RichEditorFieldConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): RichEditorField<TValues> {
    return new RichEditorField<TValues>({ kind: 'rich-editor', name, label: name })
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  minHeightClass(cls: string): this {
    this.config.minHeightClass = cls
    return this
  }

  outputFormat(fmt: RichEditorOutputFormat): this {
    this.config.outputFormat = fmt
    return this
  }

  maxLength(len: number): this {
    this.config.maxLength = len
    return this
  }

  uploadEndpoint(url: string): this {
    this.config.uploadEndpoint = url
    return this
  }

  enableTables(enabled = true): this {
    this.config.enableTables = enabled
    return this
  }

  enableBubbleMenu(enabled = true): this {
    this.config.enableBubbleMenu = enabled
    return this
  }

  enableFloatingMenu(enabled = true): this {
    this.config.enableFloatingMenu = enabled
    return this
  }

  override toConfig(): RichEditorFieldConfig<TValues> {
    return this.config
  }
}

export class MarkdownField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  MarkdownEditorFieldConfig<TValues>,
  string
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): MarkdownField<TValues> {
    return new MarkdownField<TValues>({ kind: 'markdown', name, label: name })
  }

  placeholder(text: LabelLike): this {
    this.config.placeholder = text
    return this
  }

  minHeightClass(cls: string): this {
    this.config.minHeightClass = cls
    return this
  }

  maxLength(len: number): this {
    this.config.maxLength = len
    return this
  }

  uploadEndpoint(url: string): this {
    this.config.uploadEndpoint = url
    return this
  }

  defaultViewMode(mode: 'wysiwyg' | 'split' | 'source'): this {
    this.config.defaultViewMode = mode
    return this
  }

  override toConfig(): MarkdownEditorFieldConfig<TValues> {
    return this.config
  }
}

export class FileUploadField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  FileUploadFieldConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): FileUploadField<TValues> {
    return new FileUploadField<TValues>({ kind: 'file-upload', name, label: name })
  }

  accept(value: string): this {
    this.config.accept = value
    return this
  }

  multiple(enabled = true): this {
    this.config.multiple = enabled
    return this
  }

  maxFiles(count: number): this {
    this.config.maxFiles = count
    return this
  }

  maxSizeKb(kb: number): this {
    this.config.maxSizeKb = kb
    return this
  }

  autoProceed(enabled = true): this {
    this.config.autoProceed = enabled
    return this
  }

  endpoint(url: string): this {
    this.config.endpoint = url
    return this
  }

  fieldName(name: string): this {
    this.config.fieldName = name
    return this
  }

  headers(value: Record<string, string> | ((file: File) => Record<string, string>)): this {
    this.config.headers = value
    return this
  }

  withCredentials(enabled = true): this {
    this.config.withCredentials = enabled
    return this
  }

  maxConcurrent(count: number): this {
    this.config.maxConcurrent = count
    return this
  }

  imagePreview(enabled = true): this {
    this.config.imagePreview = enabled
    return this
  }

  reorderable(enabled = true): this {
    this.config.reorderable = enabled
    return this
  }

  valueMode(mode: 'object' | 'url'): this {
    this.config.valueMode = mode
    return this
  }

  onUpload(fn: (file: File) => Promise<UploadedFileItem | string>): this {
    this.config.onUpload = fn
    return this
  }

  override toConfig(): FileUploadFieldConfig<TValues> {
    return this.config
  }
}

export class KeyValueField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  KeyValueFieldConfig<TValues>,
  Record<string, string>
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): KeyValueField<TValues> {
    return new KeyValueField<TValues>({ kind: 'key-value', name, label: name })
  }

  keyLabel(text: LabelLike): this {
    this.config.keyLabel = text
    return this
  }

  valueLabel(text: LabelLike): this {
    this.config.valueLabel = text
    return this
  }

  keyPlaceholder(text: LabelLike): this {
    this.config.keyPlaceholder = text
    return this
  }

  valuePlaceholder(text: LabelLike): this {
    this.config.valuePlaceholder = text
    return this
  }

  addLabel(text: LabelLike): this {
    this.config.addLabel = text
    return this
  }

  editableKeys(enabled = true): this {
    this.config.editableKeys = enabled
    return this
  }

  editableValues(enabled = true): this {
    this.config.editableValues = enabled
    return this
  }

  addable(enabled = true): this {
    this.config.addable = enabled
    return this
  }

  deletable(enabled = true): this {
    this.config.deletable = enabled
    return this
  }

  reorderable(enabled = true): this {
    this.config.reorderable = enabled
    return this
  }

  override toConfig(): KeyValueFieldConfig<TValues> {
    return this.config
  }
}

export class RepeaterField<
  TValues extends FormValues = FormValues,
  TItem extends FormValues = FormValues,
> extends BaseFormFieldBuilder<TValues, RepeaterFieldConfig<TValues, TItem>, TItem[]> {
  static make<TValues extends FormValues = FormValues, TItem extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): RepeaterField<TValues, TItem> {
    return new RepeaterField<TValues, TItem>({
      kind: 'repeater',
      name,
      label: name,
      defaultItem: () => ({}) as TItem,
      fields: [],
    })
  }

  fields(items: readonly FormFieldInput<TItem>[]): this {
    this.config.fields = resolveFormFields(items as readonly FormFieldInput<FormValues>[])
    return this
  }

  schema(items: readonly FormFieldInput<TItem>[]): this {
    return this.fields(items)
  }

  defaultItem(factory: () => TItem): this {
    this.config.defaultItem = factory
    return this
  }

  itemLabel(value: string | ((index: number, item: TItem) => string)): this {
    this.config.itemLabel = value
    return this
  }

  addLabel(text: LabelLike): this {
    this.config.addLabel = text
    return this
  }

  minItems(count: number): this {
    this.config.minItems = count
    return this
  }

  maxItems(count: number): this {
    this.config.maxItems = count
    return this
  }

  columns(cols: 1 | 2 | 3 | 4): this {
    this.config.columns = cols
    return this
  }

  compact(enabled = true): this {
    this.config.compact = enabled
    return this
  }

  reorderable(enabled = true): this {
    this.config.reorderable = enabled
    return this
  }

  collapsible(enabled = true): this {
    this.config.collapsible = enabled
    return this
  }

  collapsed(enabled = true): this {
    this.config.collapsed = enabled
    return this
  }

  defaultExpanded(expanded = true): this {
    this.config.collapsed = !expanded
    return this
  }

  cloneable(enabled = true): this {
    this.config.cloneable = enabled
    return this
  }

  distinct(fieldName: DeepKeyOf<TItem>): this {
    this.config.distinct = fieldName
    return this
  }

  override toConfig(): FormFieldConfig<TValues> {
    return this.config as unknown as FormFieldConfig<TValues>
  }
}

export class BuilderBlock<TData extends FormValues = FormValues> {
  private readonly config: BuilderBlockConfig

  private constructor(type: string) {
    this.config = { type, label: type, fields: [] }
  }

  static make<TData extends FormValues = FormValues>(type: string): BuilderBlock<TData> {
    return new BuilderBlock<TData>(type)
  }

  label(text: LabelLike): this {
    this.config.label = text
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  maxItems(count: number): this {
    this.config.maxItems = count
    return this
  }

  columns(cols: 1 | 2 | 3 | 4): this {
    this.config.columns = cols
    return this
  }

  defaultData(factory: () => TData): this {
    this.config.defaultData = factory
    return this
  }

  fields(items: readonly FormFieldInput<TData>[]): this {
    this.config.fields = resolveFormFields(items as readonly FormFieldInput<FormValues>[])
    return this
  }

  schema(items: readonly FormFieldInput<TData>[]): this {
    return this.fields(items)
  }

  toConfig(): BuilderBlockConfig {
    return this.config
  }
}

export class BuilderField<TValues extends FormValues = FormValues> extends BaseFormFieldBuilder<
  TValues,
  BuilderFieldConfig<TValues>,
  BuilderFieldValueItem[]
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): BuilderField<TValues> {
    return new BuilderField<TValues>({ kind: 'builder', name, label: name, blocks: [] })
  }

  blocks(items: readonly (BuilderBlock<FormValues> | BuilderBlockConfig)[]): this {
    this.config.blocks = items.map((item) =>
      item instanceof BuilderBlock ? item.toConfig() : item,
    )
    return this
  }

  addLabel(text: LabelLike): this {
    this.config.addLabel = text
    return this
  }

  minItems(count: number): this {
    this.config.minItems = count
    return this
  }

  maxItems(count: number): this {
    this.config.maxItems = count
    return this
  }

  reorderable(enabled = true): this {
    this.config.reorderable = enabled
    return this
  }

  collapsible(enabled = true): this {
    this.config.collapsible = enabled
    return this
  }

  collapsed(enabled = true): this {
    this.config.collapsed = enabled
    return this
  }

  defaultExpanded(expanded = true): this {
    this.config.collapsed = !expanded
    return this
  }

  cloneable(enabled = true): this {
    this.config.cloneable = enabled
    return this
  }
}

export class HiddenField<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  HiddenFieldConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(
    name: DeepKeyOf<TValues>,
  ): HiddenField<TValues> {
    return new HiddenField<TValues>({ kind: 'hidden', name })
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}

export class CustomField<
  TValues extends FormValues = FormValues,
  TValue = unknown,
> extends BaseFormFieldBuilder<TValues, CustomFieldConfig<TValues, TValue>, TValue> {
  static make<TValues extends FormValues = FormValues, TValue = unknown>(
    name: DeepKeyOf<TValues> | (string & {}),
  ): CustomField<TValues, TValue> {
    return new CustomField<TValues, TValue>({
      kind: 'custom',
      name,
      label: name,
      render: () => null,
    })
  }

  render(renderer: (ctx: CustomFieldRenderContext<TValues, TValue>) => VNodeChild): this {
    this.config.render = renderer
    return this
  }
}

export class Grid<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  FormGridConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(columns?: FormGridInput): Grid<TValues> {
    return new Grid<TValues>({ kind: 'grid', columns: columns ?? 2, children: [] })
  }

  columns(cols: FormGridInput): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly FormSchemaInput<TValues>[]): this {
    this.config.children = resolveFormNodes(children)
    return this
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}

export class Section<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  FormSectionConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(heading?: LabelLike): Section<TValues> {
    return new Section<TValues>({ kind: 'section', heading, children: [] })
  }

  heading(text: LabelLike): this {
    this.config.heading = text
    return this
  }

  description(text: LabelLike): this {
    this.config.description = text
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  collapsible(enabled = true): this {
    this.config.collapsible = enabled
    return this
  }

  defaultOpen(open = true): this {
    this.config.defaultOpen = open
    return this
  }

  compact(enabled = true): this {
    this.config.compact = enabled
    return this
  }

  columns(cols: FormGridInput): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly FormSchemaInput<TValues>[]): this {
    this.config.children = resolveFormNodes(children)
    return this
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}

export class Fieldset<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  FormFieldsetConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(label: LabelLike): Fieldset<TValues> {
    return new Fieldset<TValues>({ kind: 'fieldset', label, children: [] })
  }

  columns(cols: FormGridInput): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly FormSchemaInput<TValues>[]): this {
    this.config.children = resolveFormNodes(children)
    return this
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}

export class Flex<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  FormFlexConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(options?: {
    from?: 'sm' | 'md' | 'lg'
    gap?: 'sm' | 'md' | 'lg'
  }): Flex<TValues> {
    return new Flex<TValues>({
      kind: 'flex',
      from: options?.from,
      gap: options?.gap,
      children: [],
    })
  }

  from(breakpoint: 'sm' | 'md' | 'lg'): this {
    this.config.from = breakpoint
    return this
  }

  gap(size: 'sm' | 'md' | 'lg'): this {
    this.config.gap = size
    return this
  }

  schema(children: readonly FormSchemaInput<TValues>[]): this {
    this.config.children = resolveFormNodes(children)
    return this
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}

export class Callout<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  FormCalloutConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(title: LabelLike): Callout<TValues> {
    return new Callout<TValues>({ kind: 'callout', title })
  }

  description(text: LabelLike): this {
    this.config.description = text
    return this
  }

  variant(v: 'default' | 'destructive'): this {
    this.config.variant = v
    return this
  }

  danger(): this {
    this.config.variant = 'destructive'
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}

export class FormTab<TValues extends FormValues = FormValues> {
  private readonly config: FormTabItemConfig<TValues>

  private constructor(key: string) {
    this.config = { key, label: key, children: [] }
  }

  static make<TValues extends FormValues = FormValues>(key: string): FormTab<TValues> {
    return new FormTab<TValues>(key)
  }

  label(text: LabelLike): this {
    this.config.label = text
    return this
  }

  badge(text: LabelLike): this {
    this.config.badge = text
    return this
  }

  icon(comp: Component): this {
    this.config.icon = comp
    return this
  }

  columns(cols: FormGridInput): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly FormSchemaInput<TValues>[]): this {
    this.config.children = resolveFormNodes(children)
    return this
  }

  toConfig(): FormTabItemConfig<TValues> {
    return this.config
  }
}

export class Tabs<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  FormTabsConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(
    tabs: readonly (FormTab<TValues> | FormTabItemConfig<TValues>)[] = [],
  ): Tabs<TValues> {
    return new Tabs<TValues>({
      kind: 'tabs',
      tabs: tabs.map((t) => (t instanceof FormTab ? t.toConfig() : t)),
    })
  }

  tabs(items: readonly (FormTab<TValues> | FormTabItemConfig<TValues>)[]): this {
    this.config.tabs = items.map((t) => (t instanceof FormTab ? t.toConfig() : t))
    return this
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}

export class WizardStep<TValues extends FormValues = FormValues> {
  private readonly config: FormWizardStepConfig<TValues>

  private constructor(key: string) {
    this.config = { key, label: key, children: [] }
  }

  static make<TValues extends FormValues = FormValues>(key: string): WizardStep<TValues> {
    return new WizardStep<TValues>(key)
  }

  label(text: LabelLike): this {
    this.config.label = text
    return this
  }

  description(text: LabelLike): this {
    this.config.description = text
    return this
  }

  validateFields(names: readonly DeepKeyOf<TValues>[]): this {
    this.config.validateFields = names
    return this
  }

  columns(cols: FormGridInput): this {
    this.config.columns = cols
    return this
  }

  schema(children: readonly FormSchemaInput<TValues>[]): this {
    this.config.children = resolveFormNodes(children)
    return this
  }

  toConfig(): FormWizardStepConfig<TValues> {
    return this.config
  }
}

export class Wizard<TValues extends FormValues = FormValues> extends BaseFormNodeBuilder<
  TValues,
  FormWizardConfig<TValues>
> {
  static make<TValues extends FormValues = FormValues>(
    steps: readonly (WizardStep<TValues> | FormWizardStepConfig<TValues>)[] = [],
  ): Wizard<TValues> {
    return new Wizard<TValues>({
      kind: 'wizard',
      steps: steps.map((s) => (s instanceof WizardStep ? s.toConfig() : s)),
    })
  }

  steps(items: readonly (WizardStep<TValues> | FormWizardStepConfig<TValues>)[]): this {
    this.config.steps = items.map((s) => (s instanceof WizardStep ? s.toConfig() : s))
    return this
  }

  submitLabel(text: LabelLike): this {
    this.config.submitLabel = text
    return this
  }

  override toConfig(): FormSchemaNode<TValues> {
    return this.config
  }
}
