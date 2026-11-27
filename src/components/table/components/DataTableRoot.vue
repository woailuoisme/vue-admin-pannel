<script setup lang="ts" generic="TData extends object">
import type { BulkProgressState } from '../composables/useBulkActions'
import type { UseResourceTableReturn } from '../composables/useResourceTable'
import { TooltipProvider } from '@/components/ui/tooltip'
import { provideDataTableContext } from '../context'
import { TableFilterContainer } from '../filters'
import type {
  CsvColumnDef,
  FiltersLayout,
  SelectFilterConfig,
  TableBulkAction,
  TableEmptyStateConfig,
  TableFilterConfig,
  TableGridConfig,
  TableGroupingOption,
  TableTabConfig,
} from '../types'
import DataTable from './DataTable.vue'
import DataTableBulkBar from './DataTableBulkBar.vue'
import DataTableFilterIndicators from './DataTableFilterIndicators.vue'
import DataTableGrid from './DataTableGrid.vue'
import DataTableTabs from './DataTableTabs.vue'
import DataTableToolbar from './DataTableToolbar.vue'

const props = defineProps<{
  list: UseResourceTableReturn<TData>
  searchPlaceholder?: string
  tabs?: readonly TableTabConfig[]
  filters?: readonly TableFilterConfig[]
  facets?: readonly SelectFilterConfig[]
  filtersLayout?: FiltersLayout
  groupingOptions?: readonly TableGroupingOption[]
  gridConfig?: TableGridConfig<TData>
  bulkActions?: readonly TableBulkAction[]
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
}>()

provideDataTableContext<TData>({
  list: props.list,
  searchPlaceholder: () => props.searchPlaceholder ?? '',
  tabs: () => props.tabs ?? [],
  filters: () => props.filters ?? [],
  facets: () => props.facets ?? [],
  filtersLayout: () => props.filtersLayout ?? 'dropdown',
  groupingOptions: () => props.groupingOptions ?? [],
  gridConfig: () => props.gridConfig,
  bulkActions: () => props.bulkActions ?? [],
  bulkPending: () => props.bulkPending ?? false,
  bulkProgress: () => props.bulkProgress,
  exportColumns: () => props.exportColumns ?? [],
  exportFilename: () => props.exportFilename ?? props.list.resource,
  emptyTitle: () => props.emptyTitle,
  emptyDescription: () => props.emptyDescription,
  emptyState: () => props.emptyState,
  recordUrl: props.recordUrl,
  onRowClick: props.onRowClick,
  onRowHover: props.onRowHover,
  onRowLeave: props.onRowLeave,
})
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <TooltipProvider :delay-duration="200">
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
