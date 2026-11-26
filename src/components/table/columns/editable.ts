import { h, reactive } from 'vue'
import { notify } from '@/components/notification'
import type { BadgeVariants } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { i18n } from '@/locales'
import type { FilterOption } from '../types'
import {
  createAccessorColumn,
  resolveHeaderText,
  wrapCellContent,
  type CommonColumnOptions,
  type StatusDotTone,
} from './cell-wrapper'
import EditableSelectCell from './EditableSelectCell.vue'
import EditableTextInputCell from './EditableTextInputCell.vue'

interface EditablePendingState {
  pendingKeys: Set<string>
}

function createPendingTracker(): EditablePendingState {
  return reactive({
    pendingKeys: new Set<string>(),
  })
}

async function runCellMutation(
  tracker: EditablePendingState,
  rowKey: string,
  task: () => Promise<void> | void,
): Promise<void> {
  if (tracker.pendingKeys.has(rowKey)) return
  tracker.pendingKeys.add(rowKey)
  try {
    await task()
  } catch (error) {
    const msg =
      error instanceof Error && error.message
        ? error.message
        : i18n.global.t('table.editable.updateFailed')
    notify.error(msg)
  } finally {
    tracker.pendingKeys.delete(rowKey)
  }
}

export interface ToggleColumnOptions<
  TData extends object,
  TValue = boolean,
> extends CommonColumnOptions<TData, TValue> {
  onUpdate: (row: TData, nextValue: boolean) => Promise<void> | void
  disabled?: (row: TData) => boolean
  ariaLabel?: (row: TData) => string
}

export function toggleColumn<TData extends object, TValue = boolean>(
  options: ToggleColumnOptions<TData, TValue>,
) {
  const tracker = createPendingTracker()
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const original = row.original
    const checked = Boolean(getValue())
    const isDisabled = tracker.pendingKeys.has(row.id) || Boolean(options.disabled?.(original))

    const coreNode = h(
      'div',
      {
        class: 'inline-flex items-center',
        onClick: (event: MouseEvent) => event.stopPropagation(),
      },
      h(Switch, {
        modelValue: checked,
        disabled: isDisabled,
        'aria-label': options.ariaLabel?.(original) ?? resolveHeaderText(options.header),
        'onUpdate:modelValue': (val: boolean) => {
          void runCellMutation(tracker, row.id, () => options.onUpdate(original, Boolean(val)))
        },
      }),
    )

    return wrapCellContent(original, checked as TValue, coreNode, options)
  })
}

export interface CheckboxColumnOptions<
  TData extends object,
  TValue = boolean,
> extends CommonColumnOptions<TData, TValue> {
  onUpdate: (row: TData, nextValue: boolean) => Promise<void> | void
  disabled?: (row: TData) => boolean
  ariaLabel?: (row: TData) => string
}

export function checkboxColumn<TData extends object, TValue = boolean>(
  options: CheckboxColumnOptions<TData, TValue>,
) {
  const tracker = createPendingTracker()
  return createAccessorColumn<TData, TValue>(
    { align: options.align ?? 'center', ...options },
    ({ getValue, row }) => {
      const original = row.original
      const checked = Boolean(getValue())
      const isDisabled = tracker.pendingKeys.has(row.id) || Boolean(options.disabled?.(original))

      const coreNode = h(
        'div',
        {
          class: 'inline-flex items-center',
          onClick: (event: MouseEvent) => event.stopPropagation(),
        },
        h(Checkbox, {
          modelValue: checked,
          disabled: isDisabled,
          'aria-label': options.ariaLabel?.(original) ?? resolveHeaderText(options.header),
          'onUpdate:modelValue': (val: boolean | 'indeterminate') => {
            void runCellMutation(tracker, row.id, () => options.onUpdate(original, Boolean(val)))
          },
        }),
      )

      return wrapCellContent(original, checked as TValue, coreNode, {
        align: options.align ?? 'center',
        ...options,
      })
    },
  )
}

export interface SelectColumnOptions<
  TData extends object,
  TValue = string,
> extends CommonColumnOptions<TData, TValue> {
  options: readonly FilterOption[] | ((row: TData) => readonly FilterOption[])
  editMode?: 'click' | 'always'
  badgeVariant?: (value: TValue, row: TData) => BadgeVariants['variant']
  onUpdate: (row: TData, nextValue: string) => Promise<void> | void
  disabled?: (row: TData) => boolean
}

export function selectColumn<TData extends object, TValue = string>(
  options: SelectColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const raw = getValue()
    const original = row.original
    const currentValue = raw == null ? '' : String(raw)
    const selectOptions =
      typeof options.options === 'function' ? options.options(original) : options.options
    const resolvedDot: StatusDotTone | undefined =
      typeof options.statusDot === 'function' ? options.statusDot(raw, original) : options.statusDot

    const coreNode = h(EditableSelectCell, {
      key: row.id,
      value: currentValue,
      options: selectOptions,
      editMode: options.editMode ?? 'click',
      badgeVariant: options.badgeVariant?.(raw, original),
      statusDot: resolvedDot,
      disabled: Boolean(options.disabled?.(original)),
      ariaLabel: resolveHeaderText(options.header),
      onCommit: async (nextVal: string) => {
        try {
          await options.onUpdate(original, nextVal)
        } catch (error) {
          const msg =
            error instanceof Error && error.message
              ? error.message
              : i18n.global.t('table.editable.updateFailed')
          notify.error(msg)
          throw error
        }
      },
    })

    // Omit statusDot from wrapper when EditableSelectCell already renders it inside the trigger
    const { statusDot: _dot, ...wrapperOpts } = options
    return wrapCellContent(original, raw, coreNode, wrapperOpts)
  })
}

export interface TextInputColumnOptions<
  TData extends object,
  TValue = string | number,
> extends CommonColumnOptions<TData, TValue> {
  editMode?: 'click' | 'always'
  type?: 'text' | 'number'
  min?: number
  max?: number
  step?: number | string
  inputPlaceholder?: string
  displayFormat?: (value: TValue, row: TData) => string
  validate?: (nextValue: string, row: TData) => string | null | undefined
  onUpdate: (row: TData, nextValue: string) => Promise<void> | void
  disabled?: (row: TData) => boolean
}

export function textInputColumn<TData extends object, TValue = string | number>(
  options: TextInputColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, ({ getValue, row }) => {
    const original = row.original
    const raw = getValue()
    const currentVal = raw == null ? '' : typeof raw === 'number' ? raw : String(raw)
    const displayText = options.displayFormat ? options.displayFormat(raw, original) : undefined

    const coreNode = h(EditableTextInputCell, {
      key: row.id,
      value: currentVal,
      displayText,
      editMode: options.editMode ?? 'click',
      type: options.type ?? 'text',
      min: options.min,
      max: options.max,
      step: options.step,
      placeholder: options.inputPlaceholder,
      disabled: Boolean(options.disabled?.(original)),
      ariaLabel: resolveHeaderText(options.header),
      validate: options.validate ? (val: string) => options.validate!(val, original) : undefined,
      onCommit: async (nextValue: string) => {
        try {
          await options.onUpdate(original, nextValue)
        } catch (error) {
          const msg =
            error instanceof Error && error.message
              ? error.message
              : i18n.global.t('table.editable.updateFailed')
          notify.error(msg)
          throw error
        }
      },
    })

    return wrapCellContent(original, raw, coreNode, options)
  })
}
