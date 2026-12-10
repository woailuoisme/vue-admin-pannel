<script setup lang="ts">
import { computed } from 'vue'
import { FlexRender, type Header } from '@tanstack/vue-table'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  EllipsisVertical,
  EyeOff,
  HelpCircle,
  Pin,
  PinOff,
  RotateCcw,
} from '@lucide/vue'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../features'
import { useDataTableContext } from '../context'
import type { TableColumnMeta } from '../types'
import { m } from '@/paraglide/messages'

const { header } = defineProps<{
  header: Header<AdminTableFeatures, Record<string, unknown>, unknown>
}>()

const ctx = useDataTableContext()

const column = computed(() => header.column)
const meta = computed(() => column.value.columnDef.meta as TableColumnMeta | undefined)
const isSystemCol = computed(
  () => column.value.id === 'select' || column.value.id === 'actions' || column.value.id === '__index__',
)
const isActionsCol = computed(() => column.value.id === 'actions')

const canSort = computed(() => column.value.getCanSort())
const canHide = computed(() => column.value.getCanHide())
const canPin = computed(() => column.value.getCanPin())
const canResize = computed(() => column.value.getCanResize())
const isPinned = computed(() => column.value.getIsPinned())
const sorted = computed(() => column.value.getIsSorted())
const hasCustomSize = computed(() => ctx.list.columnSizing.value[column.value.id] !== undefined)

const showMenu = computed(
  () => !isSystemCol.value && (canSort.value || canPin.value || canHide.value || hasCustomSize.value),
)

function toggleActionsPin() {
  column.value.pin(isPinned.value === 'end' ? false : 'end')
}

const headerAlignClass = computed(() => {
  if (meta.value?.align === 'end') return 'justify-end'
  if (meta.value?.align === 'center') return 'justify-center'
  return 'justify-start'
})
</script>

<template>
  <div :class="cn('flex items-center gap-1', headerAlignClass)">
    <Button v-if="canSort" variant="ghost" size="sm" class="-ml-2 px-2" @click="column.toggleSorting(sorted === 'asc')">
      <FlexRender :header="header" />
      <ArrowUp v-if="sorted === 'asc'" data-icon="inline-end" />
      <ArrowDown v-else-if="sorted === 'desc'" data-icon="inline-end" />
      <ArrowUpDown v-else data-icon="inline-end" class="opacity-40" />
    </Button>

    <span v-else class="truncate">
      <FlexRender :header="header" />
    </span>

    <SafeTooltip
      v-if="isActionsCol && canPin"
      :content="isPinned === 'end' ? m.table_header_menu_unpin() : m.table_header_menu_pin_right()"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        :aria-label="isPinned === 'end' ? m.table_header_menu_unpin() : m.table_header_menu_pin_right()"
        :class="
          cn(
            'transition-opacity',
            isPinned === 'end'
              ? 'text-primary opacity-100'
              : 'text-muted-foreground opacity-45 hover:opacity-100 focus-visible:opacity-100',
          )
        "
        @click="toggleActionsPin"
      >
        <PinOff v-if="isPinned === 'end'" />
        <Pin v-else />
      </Button>
    </SafeTooltip>

    <SafeTooltip v-if="meta?.headerTooltip" :content="meta.headerTooltip">
      <button
        type="button"
        class="inline-flex shrink-0 items-center rounded-full p-0.5 text-muted-foreground hover:text-foreground"
        :aria-label="meta.headerTooltip"
      >
        <HelpCircle class="size-3.5" />
      </button>
    </SafeTooltip>

    <DropdownMenu v-if="showMenu">
      <DropdownMenuTrigger as-child>
        <Button
          variant="ghost"
          size="icon-xs"
          class="opacity-0 transition-opacity group-hover/head:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
          :aria-label="m.table_header_menu_trigger()"
        >
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" class="w-44">
        <DropdownMenuGroup v-if="canSort">
          <DropdownMenuItem @click="column.toggleSorting(false)">
            <ArrowUp />
            <span>{{ m.table_header_menu_sort_asc() }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem @click="column.toggleSorting(true)">
            <ArrowDown />
            <span>{{ m.table_header_menu_sort_desc() }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="sorted" @click="column.clearSorting()">
            <RotateCcw />
            <span>{{ m.table_header_menu_clear_sort() }}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator v-if="canSort && (canPin || canHide || hasCustomSize)" />

        <DropdownMenuGroup v-if="canPin">
          <DropdownMenuItem v-if="isPinned !== 'end'" @click="column.pin('end')">
            <Pin />
            <span>{{ m.table_header_menu_pin_right() }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="isPinned" @click="column.pin(false)">
            <PinOff />
            <span>{{ m.table_header_menu_unpin() }}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator v-if="canPin && (canHide || hasCustomSize)" />

        <DropdownMenuGroup v-if="canHide || hasCustomSize">
          <DropdownMenuItem v-if="hasCustomSize" @click="column.resetSize()">
            <RotateCcw />
            <span>{{ m.table_header_menu_reset_width() }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="canHide" @click="column.toggleVisibility(false)">
            <EyeOff />
            <span>{{ m.table_header_menu_hide_column() }}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <div
    v-if="canResize"
    role="separator"
    aria-orientation="vertical"
    :aria-label="m.table_header_menu_resize_hint()"
    :class="
      cn(
        'absolute top-0 right-0 h-full w-1.5 cursor-col-resize touch-none opacity-0 transition-opacity select-none group-hover/head:opacity-60 hover:bg-primary/60 hover:opacity-100',
        column.getIsResizing() && 'bg-primary opacity-100',
      )
    "
    @mousedown="header.getResizeHandler()($event)"
    @touchstart.passive="header.getResizeHandler()($event)"
    @dblclick.stop="column.resetSize()"
  />
</template>
