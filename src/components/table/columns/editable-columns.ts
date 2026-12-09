import { h, reactive } from 'vue'
import type { StatusDotTone } from '@/components/display'
import { notify } from '@/components/notification'
import type { BadgeVariants } from '@/components/ui/badge'
import { isApiError } from '@/lib/api-error'
import { resolveLabel } from '@/lib/reactive'
import type { FilterOption, TableColumnDef } from '../types'
import { renderCellShell, resolveRowOption } from './cell-render'
import { createColumnDef, type BaseColumnOptions } from './column-factory'
import EditableBooleanCell from './EditableBooleanCell.vue'
import EditableSelectCell from './EditableSelectCell.vue'
import EditableTextInputCell from './EditableTextInputCell.vue'
import { m } from '@/paraglide/messages'

interface EditablePendingState {
  pendingKeys: Set<string>
}

const tableTrackers = new WeakMap<object, EditablePendingState>()
const fallbackTracker: EditablePendingState = reactive({ pendingKeys: new Set<string>() })

function getPendingTracker(table?: object): EditablePendingState {
  if (!table) return fallbackTracker
  const existing = tableTrackers.get(table)
  if (existing) return existing
  const created: EditablePendingState = reactive({ pendingKeys: new Set<string>() })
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
    if (!(isApiError(error) && error.isForbidden)) {
      const msg = error instanceof Error && error.message ? error.message : m.table_editable_update_failed()
      notify.error(msg)
    }
    if (rethrow) throw error
  } finally {
    tracker.pendingKeys.delete(rowKey)
  }
}

export interface EditableColumnOptions<TData extends object, TValue, TNext> extends BaseColumnOptions<TData, TValue> {
  onUpdate?: (row: TData, nextValue: TNext) => Promise<void> | void
  disabled?: boolean | ((row: TData) => boolean)
}

function isRowCellDisabled<TData extends object, TValue, TNext>(
  pendingKey: string,
  row: TData,
  options: EditableColumnOptions<TData, TValue, TNext>,
  table?: object,
): boolean {
  const disabledOpt = options.disabled
  const predicateDisabled = typeof disabledOpt === 'function' ? disabledOpt(row) : Boolean(disabledOpt)
  return getPendingTracker(table).pendingKeys.has(pendingKey) || predicateDisabled
}

export interface EditableBooleanColumnOptions<TData extends object, TValue = boolean> extends EditableColumnOptions<
  TData,
  TValue,
  boolean
> {
  ariaLabel?: string | ((row: TData) => string)
}

function createEditableBooleanColumn<TData extends object, TValue = boolean>(
  controlKind: 'switch' | 'checkbox',
  keyOrId: string,
  options: EditableBooleanColumnOptions<TData, TValue>,
): TableColumnDef<TData> {
  const columnId = options.id ?? keyOrId
  return createColumnDef(keyOrId, options, {
    defaultAlign: controlKind === 'checkbox' ? 'center' : undefined,
    renderCell: ({ row, value, cellCtx, shellOptions }) => {
      const checked = Boolean(value)
      const rowId = cellCtx.row.id
      const pendingKey = `${columnId}:${rowId}`
      const tracker = getPendingTracker(cellCtx.table)
      const ariaLabel =
        typeof options.ariaLabel === 'function'
          ? options.ariaLabel(row)
          : (options.ariaLabel ?? resolveLabel(options.label))

      const coreNode = h(EditableBooleanCell, {
        control: controlKind,
        modelValue: checked,
        disabled: isRowCellDisabled(pendingKey, row, options, cellCtx.table),
        ariaLabel,
        onToggle: (nextVal: boolean) => {
          if (!options.onUpdate) return
          void runCellMutation(tracker, pendingKey, () => options.onUpdate!(row, nextVal))
        },
      })
      return renderCellShell(row, checked as TValue, coreNode, shellOptions)
    },
  })
}

export function toggleColumn<TData extends object = Record<string, unknown>, TValue = boolean>(
  keyOrId: string,
  options: EditableBooleanColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createEditableBooleanColumn('switch', keyOrId, options)
}

export function checkboxColumn<TData extends object = Record<string, unknown>, TValue = boolean>(
  keyOrId: string,
  options: EditableBooleanColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  return createEditableBooleanColumn('checkbox', keyOrId, options)
}

export interface SelectColumnOptions<TData extends object, TValue = string> extends EditableColumnOptions<
  TData,
  TValue,
  string
> {
  options: readonly FilterOption[] | ((row: TData) => readonly FilterOption[])
  editMode?: 'click' | 'always'
  badgeVariant?: (value: TValue, row: TData) => BadgeVariants['variant']
}

export function selectColumn<TData extends object = Record<string, unknown>, TValue = string>(
  keyOrId: string,
  options: SelectColumnOptions<TData, TValue>,
): TableColumnDef<TData> {
  const columnId = options.id ?? keyOrId
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, cellCtx, shellOptions }) => {
      const rowId = cellCtx.row.id
      const pendingKey = `${columnId}:${rowId}`
      const tracker = getPendingTracker(cellCtx.table)
      const currentValue = value == null ? '' : String(value)
      const selectOptions = typeof options.options === 'function' ? options.options(row) : options.options
      const resolvedDot: StatusDotTone | undefined = resolveRowOption(options.statusDot, value, row)

      const coreNode = h(EditableSelectCell, {
        key: rowId,
        value: currentValue,
        options: selectOptions,
        editMode: options.editMode ?? 'click',
        badgeVariant: options.badgeVariant?.(value, row),
        statusDot: resolvedDot,
        disabled: isRowCellDisabled(pendingKey, row, options, cellCtx.table),
        ariaLabel: resolveLabel(options.label),
        onCommit: (nextVal: string) =>
          runCellMutation(tracker, pendingKey, () => options.onUpdate?.(row, nextVal), true),
      })

      return renderCellShell(row, value, coreNode, { ...shellOptions, statusDot: undefined })
    },
  })
}

export interface TextInputColumnOptions<TData extends object, TValue = string | number> extends EditableColumnOptions<
  TData,
  TValue,
  string
> {
  editMode?: 'click' | 'always'
  inputType?: 'text' | 'number'
  min?: number
  max?: number
  step?: number | string
  inputPlaceholder?: string
  displayFormat?: (value: TValue, row: TData) => string
  validate?: (nextValue: string, row: TData) => string | null | undefined
}

export function textInputColumn<TData extends object = Record<string, unknown>, TValue = string | number>(
  keyOrId: string,
  options: TextInputColumnOptions<TData, TValue> = {},
): TableColumnDef<TData> {
  const columnId = options.id ?? keyOrId
  return createColumnDef(keyOrId, options, {
    renderCell: ({ row, value, cellCtx, shellOptions }) => {
      const rowId = cellCtx.row.id
      const pendingKey = `${columnId}:${rowId}`
      const tracker = getPendingTracker(cellCtx.table)
      const currentVal = value == null ? '' : typeof value === 'number' ? value : String(value)

      const coreNode = h(EditableTextInputCell, {
        key: rowId,
        value: currentVal,
        displayText: options.displayFormat ? options.displayFormat(value, row) : undefined,
        editMode: options.editMode ?? 'click',
        type: options.inputType ?? 'text',
        min: options.min,
        max: options.max,
        step: options.step,
        placeholder: options.inputPlaceholder,
        disabled: isRowCellDisabled(pendingKey, row, options, cellCtx.table),
        ariaLabel: resolveLabel(options.label),
        validate: options.validate ? (val: string) => options.validate!(val, row) : undefined,
        onCommit: (nextValue: string) =>
          runCellMutation(tracker, pendingKey, () => options.onUpdate?.(row, nextValue), true),
      })
      return renderCellShell(row, value, coreNode, shellOptions)
    },
  })
}
