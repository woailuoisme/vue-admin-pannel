import { h, type VNodeChild } from 'vue'
import { RouterLink } from 'vue-router'
import { createColumnHelper, type CellContext, type ColumnDef } from '@tanstack/vue-table'
import { Minus, MoreHorizontal } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { i18n } from '@/locales'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../composables/useResourceTable'
import type { RowActionItem } from '../types'
import {
  createAccessorColumn,
  resolveHeaderText,
  resolveIconComponent,
  type CommonColumnOptions,
} from './cell-wrapper'

export function selectionColumn<TData extends object>(
  selectAllLabel: () => string,
  selectRowLabel: () => string,
  // eslint-disable-next-line typescript/no-explicit-any
): ColumnDef<AdminTableFeatures, TData, any> {
  const helper = createColumnHelper<AdminTableFeatures, TData>()
  return helper.display({
    id: 'select',
    enableHiding: false,
    enableSorting: false,
    enableResizing: false,
    size: 44,
    header: ({ table }) => {
      const allSelected = table.getIsAllPageRowsSelected()
      const someSelected = table.getIsSomePageRowsSelected()
      const modelValue: boolean | 'indeterminate' = allSelected
        ? true
        : someSelected
          ? 'indeterminate'
          : false

      return h(
        Checkbox,
        {
          modelValue,
          'aria-label': selectAllLabel(),
          'onUpdate:modelValue': (val: boolean | 'indeterminate') => {
            table.toggleAllPageRowsSelected(Boolean(val))
          },
        },
        modelValue === 'indeterminate' ? () => h(Minus) : undefined,
      )
    },
    cell: ({ row }) =>
      h(
        'div',
        {
          class: 'inline-flex items-center',
          onClick: (event: MouseEvent) => event.stopPropagation(),
        },
        h(Checkbox, {
          modelValue: row.getIsSelected(),
          disabled: !row.getCanSelect(),
          'aria-label': selectRowLabel(),
          'onUpdate:modelValue': (val: boolean | 'indeterminate') => {
            row.toggleSelected(Boolean(val))
          },
        }),
      ),
  })
}

function resolveActionLabel<TData>(action: RowActionItem<TData>, row: TData): string {
  return typeof action.label === 'function' ? action.label(row) : action.label
}

function renderInlineAction<TData>(action: RowActionItem<TData>, row: TData): VNodeChild {
  const label = resolveActionLabel(action, row)
  const IconComp = resolveIconComponent(action.icon, action.resolveIcon, row)
  const disabled = action.disabled ? action.disabled(row) : false

  const triggerButton = action.to
    ? h(
        Button,
        {
          key: action.key,
          variant: 'ghost',
          size: 'icon-sm',
          disabled,
          asChild: !disabled,
          'aria-label': disabled ? label : undefined,
        },
        () =>
          disabled
            ? IconComp
              ? h(IconComp)
              : null
            : h(
                RouterLink,
                {
                  to: action.to!(row),
                  'aria-label': label,
                  onClick: (event: MouseEvent) => event.stopPropagation(),
                },
                () => (IconComp ? h(IconComp) : null),
              ),
      )
    : h(
        Button,
        {
          key: action.key,
          variant: 'ghost',
          size: 'icon-sm',
          disabled,
          'aria-label': label,
          class:
            action.variant === 'destructive'
              ? 'text-destructive hover:text-destructive'
              : undefined,
          onClick: (event: MouseEvent) => {
            event.stopPropagation()
            action.onClick?.(row)
          },
        },
        () => (IconComp ? h(IconComp) : null),
      )

  return h(Tooltip, { key: action.key }, () => [
    h(TooltipTrigger, { asChild: true }, () => triggerButton),
    h(TooltipContent, null, () => label),
  ])
}

function renderGroupedActionMenu<TData>(
  groupedActions: readonly RowActionItem<TData>[],
  row: TData,
): VNodeChild {
  const regularItems = groupedActions.filter((act) => act.variant !== 'destructive')
  const destructiveItems = groupedActions.filter((act) => act.variant === 'destructive')

  const renderMenuItem = (act: RowActionItem<TData>) => {
    const label = resolveActionLabel(act, row)
    const IconComp = resolveIconComponent(act.icon, act.resolveIcon, row)
    const disabled = act.disabled ? act.disabled(row) : false

    if (act.to) {
      return h(
        DropdownMenuItem,
        {
          key: act.key,
          asChild: true,
          disabled,
          variant: act.variant ?? 'default',
        },
        () =>
          h(
            RouterLink,
            {
              to: act.to!(row),
              class: 'flex w-full items-center gap-2',
            },
            () => [IconComp ? h(IconComp) : null, h('span', null, label)],
          ),
      )
    }

    return h(
      DropdownMenuItem,
      {
        key: act.key,
        disabled,
        variant: act.variant ?? 'default',
        onClick: () => act.onClick?.(row),
      },
      () => [IconComp ? h(IconComp) : null, h('span', null, label)],
    )
  }

  return h(
    'div',
    {
      class: 'inline-flex',
      onClick: (event: MouseEvent) => event.stopPropagation(),
    },
    h(DropdownMenu, null, () => [
      h(DropdownMenuTrigger, { asChild: true }, () =>
        h(
          Button,
          {
            variant: 'ghost',
            size: 'icon-sm',
            'aria-label': i18n.global.t('table.moreActions'),
            title: i18n.global.t('table.moreActions'),
          },
          () => h(MoreHorizontal),
        ),
      ),
      h(DropdownMenuContent, { align: 'end' }, () => [
        regularItems.length > 0
          ? h(DropdownMenuGroup, () => regularItems.map(renderMenuItem))
          : null,
        regularItems.length > 0 && destructiveItems.length > 0 ? h(DropdownMenuSeparator) : null,
        destructiveItems.length > 0
          ? h(DropdownMenuGroup, () => destructiveItems.map(renderMenuItem))
          : null,
      ]),
    ]),
  )
}

export function actionsColumn<TData extends object>(options: {
  header: string | (() => string)
  actions: readonly RowActionItem<TData>[]
  // eslint-disable-next-line typescript/no-explicit-any
}): ColumnDef<AdminTableFeatures, TData, any> {
  const helper = createColumnHelper<AdminTableFeatures, TData>()
  return helper.display({
    id: 'actions',
    header: () => resolveHeaderText(options.header),
    enableHiding: false,
    enableSorting: false,
    enableResizing: false,
    size: 112,
    meta: {
      align: 'end',
      exportable: false,
    },
    cell: ({ row }) => {
      const original = row.original
      const visible = options.actions.filter((act) => (act.visible ? act.visible(original) : true))
      const inline = visible.filter((act) => !act.grouped)
      const grouped = visible.filter((act) => Boolean(act.grouped))

      return h('div', { class: cn('flex items-center justify-end gap-1') }, [
        ...inline.map((act) => renderInlineAction(act, original)),
        grouped.length > 0 ? renderGroupedActionMenu(grouped, original) : null,
      ])
    },
  })
}

export interface CustomColumnOptions<
  TData extends object,
  TValue = unknown,
> extends CommonColumnOptions<TData, TValue> {
  cell: (ctx: CellContext<AdminTableFeatures, TData, TValue>) => VNodeChild
}

export function customColumn<TData extends object, TValue = unknown>(
  options: CustomColumnOptions<TData, TValue>,
) {
  return createAccessorColumn<TData, TValue>(options, options.cell)
}
