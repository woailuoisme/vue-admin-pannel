<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import { useDebouncer, useThrottler } from '@tanstack/vue-pacer'
import { useEventListener } from '@vueuse/core'
import { Download, Layers, LayoutGrid, RefreshCw, Rows3, Search, Table2, Upload, X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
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
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { SafeTooltip } from '@/components/feedback'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { hasOpenFloatingOverlay, isEditableElement } from '@/lib/dom'
import { cn } from 'cn'
import { useDataTableContext } from '../context'
import { TableFilterContainer } from '../filters'
import type { TableDensity } from '../types'
import DataTableColumnManager from './DataTableColumnManager.vue'
import DataTableSavedViews from './DataTableSavedViews.vue'
import { m } from '@/paraglide/messages'

const ctx = useDataTableContext()

const localSearch = shallowRef(ctx.list.search.value)
const toolbarRef = useTemplateRef<HTMLDivElement>('toolbarRef')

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

onScopeDispose(() => {
  searchDebouncer.cancel()
  refreshThrottler.cancel()
})

watch(
  () => ctx.list.search.value,
  (val) => {
    if (searchDebouncer.state.value.isPending && val !== '' && val === localSearch.value.trim()) {
      return
    }
    if (val !== localSearch.value) {
      searchDebouncer.cancel()
      localSearch.value = val
    }
  },
)

useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
  if (hasOpenFloatingOverlay() || isEditableElement(document.activeElement)) return
  const toolbarEl = toolbarRef.value
  if (!toolbarEl || !toolbarEl.isConnected || toolbarEl.getClientRects().length === 0) return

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

const canServerExport = computed(() => ctx.canServerExport())
const canServerImport = computed(() => ctx.canServerImport())
const groupingOptions = computed(() => ctx.groupingOptions())
const hasGridView = computed(() => Boolean(ctx.gridConfig()))
const isFetching = computed(() => ctx.list.query.isFetching.value)

const currentGroupingColumn = computed(() => ctx.list.grouping.value[0] ?? '__none__')

function onDensityChange(value: unknown) {
  if (value === 'compact' || value === 'default' || value === 'comfortable') {
    ctx.list.setDensity(value as TableDensity)
  }
}

function onViewModeChange(value: unknown) {
  if (value === 'table' || value === 'grid') {
    ctx.list.setViewMode(value)
  }
}

function onGroupingChange(value: unknown) {
  if (typeof value !== 'string') return
  ctx.list.setGrouping(value === '__none__' ? [] : [value])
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
          :placeholder="ctx.searchPlaceholder() || m.table_search_placeholder()"
          @update:model-value="onSearchInput"
        />
        <InputGroupAddon v-if="localSearch.length > 0" align="inline-end">
          <InputGroupButton size="icon-xs" :aria-label="m.actions_clear()" @click="clearSearch">
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      <TableFilterContainer placement="toolbar" />
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <slot name="extra-actions" />

      <DataTableSavedViews />

      <ToggleGroup
        v-if="hasGridView"
        type="single"
        variant="outline"
        size="sm"
        :model-value="ctx.list.viewMode.value"
        @update:model-value="onViewModeChange"
      >
        <SafeTooltip :content="m.table_layout_table_view()">
          <ToggleGroupItem value="table" :aria-label="m.table_layout_table_view()">
            <Table2 />
          </ToggleGroupItem>
        </SafeTooltip>
        <SafeTooltip :content="m.table_layout_grid_view()">
          <ToggleGroupItem value="grid" :aria-label="m.table_layout_grid_view()">
            <LayoutGrid />
          </ToggleGroupItem>
        </SafeTooltip>
      </ToggleGroup>

      <DropdownMenu v-if="groupingOptions.length > 0">
        <DropdownMenuTrigger as-child>
          <Button variant="outline" size="sm" :aria-label="m.table_grouping_label()">
            <Layers data-icon="inline-start" />
            <span>{{ m.table_grouping_label() }}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-48">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{{ m.table_grouping_group_by() }}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup :model-value="currentGroupingColumn" @update:model-value="onGroupingChange">
              <DropdownMenuRadioItem value="__none__">
                {{ m.table_grouping_none() }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem v-for="opt in groupingOptions" :key="opt.columnId" :value="opt.columnId">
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
                {{ m.table_grouping_groups_only() }}
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
          </template>
        </DropdownMenuContent>
      </DropdownMenu>

      <SafeTooltip :content="m.table_refresh()">
        <Button
          variant="outline"
          size="icon-sm"
          :disabled="isFetching"
          :aria-label="m.table_refresh()"
          @click="refreshThrottler.maybeExecute()"
        >
          <RefreshCw :class="cn(isFetching && 'animate-spin')" />
        </Button>
      </SafeTooltip>

      <Button v-if="canServerImport" variant="outline" size="sm" @click="ctx.openImportDialog()">
        <Upload data-icon="inline-start" />
        {{ m.actions_import() }}
      </Button>

      <Button v-if="canServerExport" variant="outline" size="sm" @click="ctx.openExportDialog('filtered')">
        <Download data-icon="inline-start" />
        {{ m.actions_export() }}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="outline" size="icon-sm" :aria-label="m.table_density()">
            <Rows3 />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-44">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{{ m.table_density() }}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup :model-value="ctx.list.density.value" @update:model-value="onDensityChange">
              <DropdownMenuRadioItem value="compact">
                {{ m.table_density_compact() }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="default">
                {{ m.table_density_default() }}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="comfortable">
                {{ m.table_density_comfortable() }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              :model-value="ctx.list.striped.value"
              @update:model-value="(val) => ctx.list.setStriped(Boolean(val))"
            >
              {{ m.table_layout_striped() }}
            </DropdownMenuCheckboxItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <DataTableColumnManager />
    </div>
  </div>
</template>
