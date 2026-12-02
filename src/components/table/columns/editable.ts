import { h, reactive, type VNodeChild } from 'vue'
import type { CellContext } from '@tanstack/vue-table'
import { notify } from '@/components/notification'
import type { BadgeVariants } from '@/components/ui/badge'
import type { DeepKeyOf } from '@/lib/path'
import { i18n } from '@/locales'
import type { StatusDotTone } from '@/components/display'
import type { AdminTableFeatures } from '../features'
import type { FilterOption } from '../types'
import { BaseColumn } from './base-column'
import { renderCellShell, resolveRowOption, resolveText } from './cell-render'
import EditableBooleanCell from './EditableBooleanCell.vue'
import EditableSelectCell from './EditableSelectCell.vue'
import EditableTextInputCell from './EditableTextInputCell.vue'

interface EditablePendingState {
  pendingKeys: Set<string>
}

const tableTrackers = new WeakMap<object, EditablePendingState>()
const fallbackTracker: EditablePendingState = reactive({ pendingKeys: new Set<string>() })

function getPendingTracker(table?: object): EditablePendingState {
  if (!table) {
    return fallbackTracker
  }
  const existing = tableTrackers.get(table)
  if (existing) return existing
  const created = reactive({
    pendingKeys: new Set<string>(),
  })
  tableTrackers.set(table, created)
  return created
}

async function runCellMutation(
  tracker: EditablePendingState,
  rowKey: string,
  task: () => Promise<void> | void,
  rethrow = false,
): Promise<void> {
  if (tracker.pendingKeys.has(rowKey)) return
  tracker.pendingKeys.add(rowKey)
  try {
    await task()
  } catch (error) {
    const msg = error instanceof Error && error.message ? error.message : i18n.global.t('table.editable.updateFailed')
    notify.error(msg)
    if (rethrow) {
      throw error
    }
  } finally {
    tracker.pendingKeys.delete(rowKey)
  }
}

abstract class EditableColumn<TData extends object, TValue, TNext> extends BaseColumn<TData, TValue> {
  protected updateHandler?: (row: TData, nextValue: TNext) => Promise<void> | void
  protected disabledResolver?: (row: TData) => boolean

  onUpdate(handler: (row: TData, nextValue: TNext) => Promise<void> | void): this {
    this.updateHandler = handler
    return this
  }

  disabled(predicate: boolean | ((row: TData) => boolean) = true): this {
    this.disabledResolver = typeof predicate === 'function' ? predicate : () => predicate
    return this
  }

  protected pendingKey(rowId: string): string {
    return `${this.columnId}:${rowId}`
  }

  protected getTracker(table?: object): EditablePendingState {
    return getPendingTracker(table)
  }

  protected isRowDisabled(rowId: string, row: TData, table?: object): boolean {
    return getPendingTracker(table).pendingKeys.has(this.pendingKey(rowId)) || Boolean(this.disabledResolver?.(row))
  }
}

abstract class EditableBooleanColumn<TData extends object, TValue = boolean> extends EditableColumn<
  TData,
  TValue,
  boolean
> {
  protected abstract readonly controlKind: 'switch' | 'checkbox'
  protected ariaLabelResolver?: (row: TData) => string

  ariaLabel(resolver: string | ((row: TData) => string)): this {
    this.ariaLabelResolver = typeof resolver === 'function' ? resolver : () => resolver
    return this
  }

  protected renderCell(row: TData, value: TValue, ctx: CellContext<AdminTableFeatures, TData, unknown>): VNodeChild {
    const checked = Boolean(value)
    const rowId = ctx.row.id
    const tracker = this.getTracker(ctx.table)
    const coreNode = h(EditableBooleanCell, {
      control: this.controlKind,
      modelValue: checked,
      disabled: this.isRowDisabled(rowId, row, ctx.table),
      ariaLabel: this.ariaLabelResolver?.(row) ?? resolveText(this.headerText),
      onToggle: (nextVal: boolean) => {
        if (!this.updateHandler) return
        void runCellMutation(tracker, this.pendingKey(rowId), () => this.updateHandler!(row, nextVal))
      },
    })

    return renderCellShell(row, checked as TValue, coreNode, this.getShellOptions())
  }
}

export class ToggleColumn<
  TData extends object = Record<string, unknown>,
  TValue = boolean,
> extends EditableBooleanColumn<TData, TValue> {
  protected readonly controlKind = 'switch' as const

  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    key: DeepKeyOf<TData>,
  ): ToggleColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): ToggleColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): ToggleColumn<TData, TValue> {
    return new ToggleColumn<TData, TValue>(keyOrId, accessorFn)
  }
}

export class CheckboxColumn<
  TData extends object = Record<string, unknown>,
  TValue = boolean,
> extends EditableBooleanColumn<TData, TValue> {
  protected readonly controlKind = 'checkbox' as const

  constructor(keyOrId: string, accessorFn?: (row: TData) => TValue) {
    super(keyOrId, accessorFn)
    this.cellAlign = 'center'
  }

  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    key: DeepKeyOf<TData>,
  ): CheckboxColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): CheckboxColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = boolean>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): CheckboxColumn<TData, TValue> {
    return new CheckboxColumn<TData, TValue>(keyOrId, accessorFn)
  }
}

export class SelectColumn<TData extends object = Record<string, unknown>, TValue = string> extends EditableColumn<
  TData,
  TValue,
  string
> {
  private optionsSource: readonly FilterOption[] | ((row: TData) => readonly FilterOption[]) = []
  private editModeOpt: 'click' | 'always' = 'click'
  private badgeVariantResolver?: (value: TValue, row: TData) => BadgeVariants['variant']

  static make<TData extends object = Record<string, unknown>, TValue = string>(
    key: DeepKeyOf<TData>,
  ): SelectColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): SelectColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): SelectColumn<TData, TValue> {
    return new SelectColumn<TData, TValue>(keyOrId, accessorFn)
  }

  options(source: readonly FilterOption[] | ((row: TData) => readonly FilterOption[])): this {
    this.optionsSource = source
    return this
  }

  editMode(mode: 'click' | 'always'): this {
    this.editModeOpt = mode
    return this
  }

  badgeVariant(resolver: (value: TValue, row: TData) => BadgeVariants['variant']): this {
    this.badgeVariantResolver = resolver
    return this
  }

  protected override getExportFormatter() {
    if (this.exportValueFn) return this.exportValueFn
    return (row: TData) => {
      const value = this.resolveRawValue(row)
      if (value === null || value === undefined || value === '') return ''
      const opts = typeof this.optionsSource === 'function' ? this.optionsSource(row) : this.optionsSource
      const match = opts.find((opt) => opt.value === String(value))
      return match ? resolveText(match.label) : String(value)
    }
  }

  protected renderCell(row: TData, value: TValue, ctx: CellContext<AdminTableFeatures, TData, unknown>): VNodeChild {
    const rowId = ctx.row.id
    const tracker = this.getTracker(ctx.table)
    const currentValue = value == null ? '' : String(value)
    const selectOptions = typeof this.optionsSource === 'function' ? this.optionsSource(row) : this.optionsSource
    const resolvedDot: StatusDotTone | undefined = resolveRowOption(this.statusDotOpt, value, row)

    const coreNode = h(EditableSelectCell, {
      key: rowId,
      value: currentValue,
      options: selectOptions,
      editMode: this.editModeOpt,
      badgeVariant: this.badgeVariantResolver?.(value, row),
      statusDot: resolvedDot,
      disabled: this.isRowDisabled(rowId, row, ctx.table),
      ariaLabel: resolveText(this.headerText),
      onCommit: (nextVal: string) =>
        runCellMutation(tracker, this.pendingKey(rowId), () => this.updateHandler?.(row, nextVal), true),
    })

    // Omit statusDot from wrapper when EditableSelectCell already renders it inside the trigger
    return renderCellShell(row, value, coreNode, this.getShellOptions({ statusDot: undefined }))
  }
}

export class TextInputColumn<
  TData extends object = Record<string, unknown>,
  TValue = string | number,
> extends EditableColumn<TData, TValue, string> {
  private editModeOpt: 'click' | 'always' = 'click'
  private inputKind: 'text' | 'number' = 'text'
  private minVal?: number
  private maxVal?: number
  private stepVal?: number | string
  private inputPlaceholderText?: string
  private displayFormatFn?: (value: TValue, row: TData) => string
  private validateFn?: (nextValue: string, row: TData) => string | null | undefined

  static make<TData extends object = Record<string, unknown>, TValue = string | number>(
    key: DeepKeyOf<TData>,
  ): TextInputColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string | number>(
    id: string,
    accessorFn: (row: TData) => TValue,
  ): TextInputColumn<TData, TValue>
  static make<TData extends object = Record<string, unknown>, TValue = string | number>(
    keyOrId: string,
    accessorFn?: (row: TData) => TValue,
  ): TextInputColumn<TData, TValue> {
    return new TextInputColumn<TData, TValue>(keyOrId, accessorFn)
  }

  editMode(mode: 'click' | 'always'): this {
    this.editModeOpt = mode
    return this
  }

  inputType(type: 'text' | 'number'): this {
    this.inputKind = type
    return this
  }

  min(value: number): this {
    this.minVal = value
    return this
  }

  max(value: number): this {
    this.maxVal = value
    return this
  }

  step(value: number | string): this {
    this.stepVal = value
    return this
  }

  inputPlaceholder(text: string): this {
    this.inputPlaceholderText = text
    return this
  }

  displayFormat(formatter: (value: TValue, row: TData) => string): this {
    this.displayFormatFn = formatter
    return this
  }

  validate(validator: (nextValue: string, row: TData) => string | null | undefined): this {
    this.validateFn = validator
    return this
  }

  protected renderCell(row: TData, value: TValue, ctx: CellContext<AdminTableFeatures, TData, unknown>): VNodeChild {
    const rowId = ctx.row.id
    const tracker = this.getTracker(ctx.table)
    const currentVal = value == null ? '' : typeof value === 'number' ? value : String(value)
    const displayText = this.displayFormatFn ? this.displayFormatFn(value, row) : undefined

    const coreNode = h(EditableTextInputCell, {
      key: rowId,
      value: currentVal,
      displayText,
      editMode: this.editModeOpt,
      type: this.inputKind,
      min: this.minVal,
      max: this.maxVal,
      step: this.stepVal,
      placeholder: this.inputPlaceholderText,
      disabled: this.isRowDisabled(rowId, row, ctx.table),
      ariaLabel: resolveText(this.headerText),
      validate: this.validateFn ? (val: string) => this.validateFn!(val, row) : undefined,
      onCommit: (nextValue: string) =>
        runCellMutation(tracker, this.pendingKey(rowId), () => this.updateHandler?.(row, nextValue), true),
    })

    return renderCellShell(row, value, coreNode, this.getShellOptions())
  }
}
