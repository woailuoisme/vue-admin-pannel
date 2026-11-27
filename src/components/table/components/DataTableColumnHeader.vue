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
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../composables/useResourceTable'
import { useDataTableContext } from '../context'
import type { TableColumnMeta } from '../types'

const props = defineProps<{
  header: Header<AdminTableFeatures, Record<string, unknown>, unknown>
}>()

const ctx = useDataTableContext()
const { t } = useI18n()

const column = computed(() => props.header.column)
const meta = computed(() => column.value.columnDef.meta as TableColumnMeta | undefined)
const isSystemCol = computed(
  () =>
    column.value.id === 'select' ||
    column.value.id === 'actions' ||
    column.value.id === '__index__',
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
  () =>
    !isSystemCol.value && (canSort.value || canPin.value || canHide.value || hasCustomSize.value),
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
    <Button
      v-if="canSort"
      variant="ghost"
      size="sm"
      class="-ml-2 h-8 px-2"
      @click="column.toggleSorting(sorted === 'asc')"
    >
      <FlexRender :render="column.columnDef.header" :props="header.getContext()" />
      <ArrowUp v-if="sorted === 'asc'" data-icon="inline-end" />
      <ArrowDown v-else-if="sorted === 'desc'" data-icon="inline-end" />
      <ArrowUpDown v-else data-icon="inline-end" class="opacity-40" />
    </Button>

    <span v-else class="truncate">
      <FlexRender :render="column.columnDef.header" :props="header.getContext()" />
    </span>

    <Button
      v-if="isActionsCol && canPin"
      type="button"
      variant="ghost"
      size="icon-xs"
      :aria-label="
        isPinned === 'end' ? t('table.headerMenu.unpin') : t('table.headerMenu.pinRight')
      "
      :title="isPinned === 'end' ? t('table.headerMenu.unpin') : t('table.headerMenu.pinRight')"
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

    <TooltipProvider v-if="meta?.headerTooltip" :delay-duration="200">
      <Tooltip>
        <TooltipTrigger as-child>
          <button
            type="button"
            class="inline-flex shrink-0 items-center rounded-full p-0.5 text-muted-foreground hover:text-foreground"
            :aria-label="meta.headerTooltip"
          >
            <HelpCircle class="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent class="max-w-xs">{{ meta.headerTooltip }}</TooltipContent>
      </Tooltip>
    </TooltipProvider>

    <DropdownMenu v-if="showMenu">
      <DropdownMenuTrigger as-child>
        <Button
          variant="ghost"
          size="icon-xs"
          class="opacity-0 transition-opacity group-hover/head:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
          :aria-label="t('table.headerMenu.trigger')"
        >
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" class="w-44">
        <DropdownMenuGroup v-if="canSort">
          <DropdownMenuItem @click="column.toggleSorting(false)">
            <ArrowUp />
            <span>{{ t('table.headerMenu.sortAsc') }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem @click="column.toggleSorting(true)">
            <ArrowDown />
            <span>{{ t('table.headerMenu.sortDesc') }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="sorted" @click="column.clearSorting()">
            <RotateCcw />
            <span>{{ t('table.headerMenu.clearSort') }}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator v-if="canSort && (canPin || canHide || hasCustomSize)" />

        <DropdownMenuGroup v-if="canPin">
          <DropdownMenuItem v-if="isPinned !== 'start'" @click="column.pin('start')">
            <Pin />
            <span>{{ t('table.headerMenu.pinLeft') }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="isPinned !== 'end'" @click="column.pin('end')">
            <Pin />
            <span>{{ t('table.headerMenu.pinRight') }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="isPinned" @click="column.pin(false)">
            <PinOff />
            <span>{{ t('table.headerMenu.unpin') }}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>

        <DropdownMenuSeparator v-if="canPin && (canHide || hasCustomSize)" />

        <DropdownMenuGroup v-if="canHide || hasCustomSize">
          <DropdownMenuItem v-if="hasCustomSize" @click="column.resetSize()">
            <RotateCcw />
            <span>{{ t('table.headerMenu.resetWidth') }}</span>
          </DropdownMenuItem>
          <DropdownMenuItem v-if="canHide" @click="column.toggleVisibility(false)">
            <EyeOff />
            <span>{{ t('table.headerMenu.hideColumn') }}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>

  <div
    v-if="canResize"
    role="separator"
    aria-orientation="vertical"
    :title="t('table.headerMenu.resizeHint')"
    :class="
      cn(
        'absolute top-0 right-0 h-full w-1.5 cursor-col-resize select-none touch-none opacity-0 transition-opacity hover:bg-primary/60 hover:opacity-100 group-hover/head:opacity-60',
        column.getIsResizing() && 'bg-primary opacity-100',
      )
    "
    @mousedown="header.getResizeHandler()($event)"
    @touchstart.passive="header.getResizeHandler()($event)"
    @dblclick.stop="column.resetSize()"
  />
</template>
