<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useDebouncer, useThrottler } from '@tanstack/vue-pacer'
import { useEventListener } from '@vueuse/core'
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  Download,
  Layers,
  LayoutGrid,
  RefreshCw,
  Rows3,
  Search,
  Table2,
  X,
} from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { SafeTooltip } from '@/components/feedback'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { useDataTableContext } from '../context'
import { TableFilterContainer } from '../filters'
import type { TableDensity } from '../types'
import { deriveCsvColumnsFromTable, exportRowsToCsv } from '../utils/csv'
import { resolveColumnLabel } from '../utils/summary'

const ctx = useDataTableContext()
const { t } = useI18n()

const localSearch = shallowRef(ctx.list.search.value)
const toolbarRef = useTemplateRef<HTMLDivElement>('toolbarRef')

watch(
  () => ctx.list.search.value,
  (val) => {
    if (val !== localSearch.value) {
      searchDebouncer.cancel()
      localSearch.value = val
    }
  },
)

const searchDebouncer = useDebouncer(
  (val: string) => {
    ctx.list.setSearch(val)
  },
  { wait: 250 },
  (state) => ({ isPending: state.isPending }),
)

const refreshThrottler = useThrottler(
  () => {
    void ctx.list.refetch()
  },
  { wait: 400 },
)

useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
  if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
  const toolbarEl = toolbarRef.value
  if (!toolbarEl || !toolbarEl.isConnected || toolbarEl.getClientRects().length === 0) return

  const active = document.activeElement as HTMLElement | null
  if (
    active &&
    (active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.tagName === 'SELECT' ||
      active.isContentEditable)
  ) {
    return
  }
  const input = toolbarEl.querySelector('input')
  if (input) {
    event.preventDefault()
    input.focus()
    input.select()
  }
})

function onSearchInput(val: string | number) {
  const str = String(val)
  localSearch.value = str
  searchDebouncer.maybeExecute(str)
}

function clearSearch() {
  searchDebouncer.cancel()
  localSearch.value = ''
  ctx.list.setSearch('')
}

const exportColumns = computed(
  () => ctx.exportColumns?.() ?? deriveCsvColumnsFromTable(ctx.list.table),
)
const groupingOptions = computed(() => ctx.groupingOptions?.() ?? [])
const hasGridView = computed(() => Boolean(ctx.gridConfig?.()))
const isFetching = computed(() => ctx.list.query.isFetching.value)

const currentGroupingColumn = computed(() => ctx.list.grouping.value[0] ?? '__none__')

const manageableColumns = computed(() => {
  const leafCols = ctx.list.table
    .getAllLeafColumns()
    .filter((col) => col.id !== 'select' && col.id !== 'actions')
  const order = ctx.list.columnOrder.value
  if (order.length === 0) {
    return leafCols
  }
  const indexMap = new Map(order.map((id, idx) => [id, idx]))
  return leafCols.toSorted((a, b) => {
    const ia = indexMap.get(a.id) ?? Number.MAX_SAFE_INTEGER
    const ib = indexMap.get(b.id) ?? Number.MAX_SAFE_INTEGER
    return ia - ib
  })
})

const manageableColumnIds = computed(() => manageableColumns.value.map((col) => col.id))

const actionsColumnRef = computed(() => ctx.list.table.getColumn('actions'))
const isActionsPinnedEnd = computed(() => actionsColumnRef.value?.getIsPinned() === 'end')

function togglePinActionsEnd(pinned: boolean) {
  actionsColumnRef.value?.pin(pinned ? 'end' : false)
}

function onDensityChange(value: unknown) {
  if (value === 'compact' || value === 'default' || value === 'comfortable') {
    ctx.list.setDensity(value as TableDensity)
  }
}

function onGroupingChange(value: unknown) {
  if (typeof value !== 'string') return
  ctx.list.setGrouping(value === '__none__' ? [] : [value])
}

function handleExportCsv() {
  const cols = exportColumns.value
  const rows = ctx.list.items.value
  if (cols.length === 0) return
  const filename = ctx.exportFilename?.() ?? ctx.list.resource
  exportRowsToCsv(filename, cols, rows)
  notify.success(t('table.exportDone', { count: rows.length }))
}
</script>

<template>
  <div ref="toolbarRef" class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div class="flex flex-1 flex-wrap items-center gap-2">
      <InputGroup class="w-full sm:max-w-72">
        <InputGroupAddon>
          <Spinner v-if="searchDebouncer.state.value.isPending" />
          <Search v-else />
        </InputGroupAddon>
        <InputGroupInput
          :model-value="localSearch"
          :placeholder="ctx.searchPlaceholder?.() || t('table.searchPlaceholder')"
          @update:model-value="onSearchInput"
        />
        <InputGroupAddon v-if="localSearch.length > 0" align="inline-end">
          <InputGroupButton size="icon-xs" :aria-label="t('actions.clear')" @click="clearSearch">
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      <TableFilterContainer placement="toolbar" />
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <slot name="extra-actions" />

      <ToggleGroup
        v-if="hasGridView"
        type="single"
        variant="outline"
        size="sm"
        :model-value="ctx.list.viewMode.value"
        @update:model-value="(val) => val && ctx.list.setViewMode(val as 'table' | 'grid')"
      >
        <SafeTooltip :content="t('table.layout.tableView')">
          <ToggleGroupItem value="table" :aria-label="t('table.layout.tableView')">
            <Table2 />
          </ToggleGroupItem>
        </SafeTooltip>
        <SafeTooltip :content="t('table.layout.gridView')">
          <ToggleGroupItem value="grid" :aria-label="t('table.layout.gridView')">
            <LayoutGrid />
          </ToggleGroupItem>
        </SafeTooltip>
      </ToggleGroup>

      <DropdownMenu v-if="groupingOptions.length > 0">
        <DropdownMenuTrigger as-child>
          <Button variant="outline" size="sm" :aria-label="t('table.grouping.label')">
            <Layers data-icon="inline-start" />
            <span>{{ t('table.grouping.label') }}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{{ t('table.grouping.groupBy') }}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              :model-value="currentGroupingColumn"
              @update:model-value="onGroupingChange"
            >
              <DropdownMenuRadioItem value="__none__">
                {{ t('table.grouping.none') }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem
                v-for="opt in groupingOptions"
                :key="opt.columnId"
                :value="opt.columnId"
              >
                {{ opt.label }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>

          <template v-if="ctx.list.grouping.value.length > 0">
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuCheckboxItem
                :model-value="ctx.list.groupsOnly.value"
                @update:model-value="(val) => ctx.list.setGroupsOnly(Boolean(val))"
              >
                {{ t('table.grouping.groupsOnly') }}
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
          </template>
        </DropdownMenuContent>
      </DropdownMenu>

      <SafeTooltip :content="t('table.refresh')">
        <Button
          variant="outline"
          size="icon-sm"
          :disabled="isFetching"
          :aria-label="t('table.refresh')"
          @click="refreshThrottler.maybeExecute()"
        >
          <RefreshCw :class="cn(isFetching && 'animate-spin')" />
        </Button>
      </SafeTooltip>

      <Button v-if="exportColumns.length > 0" variant="outline" size="sm" @click="handleExportCsv">
        <Download data-icon="inline-start" />
        {{ t('actions.exportCsv') }}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="outline" size="icon-sm" :aria-label="t('table.density')">
            <Rows3 />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-44">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{{ t('table.density') }}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              :model-value="ctx.list.density.value"
              @update:model-value="onDensityChange"
            >
              <DropdownMenuRadioItem value="compact">
                {{ t('table.densityCompact') }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="default">
                {{ t('table.densityDefault') }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="comfortable">
                {{ t('table.densityComfortable') }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              :model-value="ctx.list.striped.value"
              @update:model-value="(val) => ctx.list.setStriped(Boolean(val))"
            >
              {{ t('table.layout.striped') }}
            </DropdownMenuCheckboxItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Popover v-if="manageableColumns.length > 0">
        <PopoverTrigger as-child>
          <Button variant="outline" size="sm">
            <Columns3 data-icon="inline-start" />
            {{ t('table.columns') }}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" class="w-64">
          <div class="flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-sm font-medium">{{ t('table.columnManagerTitle') }}</span>
              <Button variant="ghost" size="xs" @click="ctx.list.resetColumns()">
                {{ t('table.resetColumns') }}
              </Button>
            </div>
            <Separator />
            <div class="flex flex-col gap-1">
              <div
                v-for="(column, index) in manageableColumns"
                :key="column.id"
                class="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-muted/60"
              >
                <label class="flex flex-1 cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    :model-value="column.getIsVisible()"
                    :disabled="!column.getCanHide()"
                    @update:model-value="(val) => column.toggleVisibility(Boolean(val))"
                  />
                  <span class="truncate">{{ resolveColumnLabel(column) }}</span>
                </label>
                <div class="flex items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    :disabled="index === 0"
                    :aria-label="t('table.moveUp')"
                    @click="ctx.list.moveColumnOrder(column.id, 'up', manageableColumnIds)"
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    :disabled="index === manageableColumns.length - 1"
                    :aria-label="t('table.moveDown')"
                    @click="ctx.list.moveColumnOrder(column.id, 'down', manageableColumnIds)"
                  >
                    <ArrowDown />
                  </Button>
                </div>
              </div>
            </div>
            <template v-if="actionsColumnRef?.getCanPin()">
              <Separator />
              <label class="flex cursor-pointer items-center justify-between gap-2 text-sm">
                <span>{{ t('table.pinActions') }}</span>
                <Switch
                  :model-value="isActionsPinnedEnd"
                  :aria-label="t('table.pinActions')"
                  @update:model-value="togglePinActionsEnd"
                />
              </label>
            </template>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  </div>
</template>
