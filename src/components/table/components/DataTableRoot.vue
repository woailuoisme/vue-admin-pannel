<script setup lang="ts" generic="TData extends object">
import { computed, shallowRef, useId, watch } from 'vue'
import type { BulkProgressState } from '../composables/useBulkActions'
import type { UseResourceTableReturn } from '../composables/useResourceTable'
import { TooltipProvider } from '@/components/ui/tooltip'
import { provideDataTableContext } from '../context'
import { resolveFilters, resolveTabs, TableFilterContainer } from '../filters'
import { countFilterActiveItems } from '../filters/filter-state'
import type {
  BulkAction,
  CsvColumnDef,
  FiltersLayout,
  TableEmptyStateConfig,
  TableFilterInput,
  TableGridConfig,
  TableGroupingOption,
  TableTabInput,
} from '../types'
import DataTable from './DataTable.vue'
import DataTableBulkBar from './DataTableBulkBar.vue'
import DataTableFilterIndicators from './DataTableFilterIndicators.vue'
import DataTableGrid from './DataTableGrid.vue'
import DataTableTabs from './DataTableTabs.vue'
import DataTableToolbar from './DataTableToolbar.vue'

const props = withDefaults(
  defineProps<{
    list: UseResourceTableReturn<TData>
    searchPlaceholder?: string
    tabs?: readonly TableTabInput[]
    filters?: readonly TableFilterInput[]
    filtersLayout?: FiltersLayout
    filtersDefaultOpen?: boolean
    groupingOptions?: readonly TableGroupingOption[]
    gridConfig?: TableGridConfig<TData>
    bulkActions?: readonly BulkAction[]
    bulkPending?: boolean
    bulkProgress?: BulkProgressState
    exportColumns?: readonly CsvColumnDef<TData>[]
    exportFilename?: string
    emptyTitle?: string
    emptyDescription?: string
    emptyState?: TableEmptyStateConfig
    recordUrl?: (row: TData) => string | undefined
    onRowClick?: (row: TData) => void
    onRowHover?: (row: TData) => void
    onRowLeave?: () => void
  }>(),
  {
    filtersDefaultOpen: undefined,
  },
)

const resolvedTabs = computed(() => resolveTabs(props.tabs ?? []))
const resolvedFilters = computed(() => resolveFilters(props.filters ?? []))

const activeFilterCount = computed(() =>
  resolvedFilters.value.reduce(
    (sum, filter) => sum + countFilterActiveItems(filter, props.list.filters.value),
    0,
  ),
)
const inlineFilterOpen = shallowRef(props.filtersDefaultOpen ?? activeFilterCount.value > 0)
const inlineFilterPanelId = useId()

watch(activeFilterCount, (count) => {
  if (count > 0) {
    inlineFilterOpen.value = true
  }
})

provideDataTableContext<TData>({
  list: props.list,
  searchPlaceholder: () => props.searchPlaceholder ?? '',
  tabs: () => resolvedTabs.value,
  filters: () => resolvedFilters.value,
  filtersLayout: () => props.filtersLayout ?? 'dropdown',
  inlineFilterOpen,
  inlineFilterPanelId,
  groupingOptions: () => props.groupingOptions ?? [],
  gridConfig: () => props.gridConfig,
  bulkActions: () => props.bulkActions ?? [],
  bulkPending: () => props.bulkPending ?? false,
  bulkProgress: () => props.bulkProgress,
  exportColumns: () => props.exportColumns,
  exportFilename: () => props.exportFilename ?? props.list.resource,
  emptyTitle: () => props.emptyTitle,
  emptyDescription: () => props.emptyDescription,
  emptyState: () => props.emptyState,
  recordUrl: (row) => props.recordUrl?.(row),
  onRowClick: props.onRowClick ? (row) => props.onRowClick?.(row) : undefined,
  onRowHover: (row) => props.onRowHover?.(row),
  onRowLeave: () => props.onRowLeave?.(),
})
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <TooltipProvider :delay-duration="200" ignore-non-keyboard-focus>
      <slot>
        <DataTableTabs />
        <DataTableToolbar>
          <template #extra-actions>
            <slot name="extra-actions" />
          </template>
        </DataTableToolbar>
        <TableFilterContainer placement="above-content" />
        <DataTableFilterIndicators />
        <DataTableBulkBar />
        <DataTableGrid v-if="list.viewMode.value === 'grid' && gridConfig" />
        <DataTable v-else />
      </slot>
    </TooltipProvider>
  </div>
</template>
