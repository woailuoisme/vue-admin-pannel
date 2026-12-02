<script setup lang="ts" generic="TData extends object">
import { computed, readonly, shallowRef, useId, watch } from 'vue'
import { ActionModalHost, useActionScope } from '@/components/action'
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

const {
  list,
  searchPlaceholder = undefined,
  tabs = undefined,
  filters = undefined,
  filtersLayout = undefined,
  filtersDefaultOpen = undefined,
  groupingOptions = undefined,
  gridConfig = undefined,
  embedded = false,
  bulkActions = undefined,
  bulkPending = false,
  bulkProgress = undefined,
  exportColumns = undefined,
  exportFilename = undefined,
  emptyTitle = undefined,
  emptyDescription = undefined,
  emptyState = undefined,
  recordUrl = undefined,
  onRowClick = undefined,
  onRowHover = undefined,
  onRowLeave = undefined,
} = defineProps<{
  list: UseResourceTableReturn<TData>
  searchPlaceholder?: string
  tabs?: readonly TableTabInput[]
  filters?: readonly TableFilterInput[]
  filtersLayout?: FiltersLayout
  filtersDefaultOpen?: boolean
  groupingOptions?: readonly TableGroupingOption[]
  gridConfig?: TableGridConfig<TData>
  embedded?: boolean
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
}>()

const resolvedTabs = computed(() => resolveTabs(tabs ?? []))
const resolvedFilters = computed(() => resolveFilters(filters ?? []))

const activeFilterCount = computed(() =>
  resolvedFilters.value.reduce((sum, filter) => sum + countFilterActiveItems(filter, list.filters.value), 0),
)
const inlineFilterOpen = shallowRef(filtersDefaultOpen ?? activeFilterCount.value > 0)
const inlineFilterPanelId = useId()

watch(activeFilterCount, (count, prevCount) => {
  if ((prevCount ?? 0) === 0 && count > 0) {
    inlineFilterOpen.value = true
  }
})

provideDataTableContext<TData>({
  list,
  searchPlaceholder: () => searchPlaceholder ?? '',
  tabs: () => resolvedTabs.value,
  filters: () => resolvedFilters.value,
  filtersLayout: () => filtersLayout ?? 'dropdown',
  inlineFilterOpen: readonly(inlineFilterOpen),
  setInlineFilterOpen: (next: boolean) => {
    inlineFilterOpen.value = next
  },
  inlineFilterPanelId,
  groupingOptions: () => groupingOptions ?? [],
  gridConfig: () => gridConfig,
  bulkActions: () => bulkActions ?? [],
  bulkPending: () => bulkPending,
  bulkProgress: () => bulkProgress,
  exportColumns: () => exportColumns,
  exportFilename: () => exportFilename ?? list.resource,
  emptyTitle: () => emptyTitle,
  emptyDescription: () => emptyDescription,
  emptyState: () => emptyState,
  recordUrl: recordUrl ? (row) => recordUrl(row) : undefined,
  onRowClick: onRowClick ? (row) => onRowClick(row) : undefined,
  onRowHover: (row) => onRowHover?.(row),
  onRowLeave: () => onRowLeave?.(),
})

const { runner: tableActionRunner, ownsHost: ownsActionHost } = useActionScope()
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <TooltipProvider :delay-duration="200" ignore-non-keyboard-focus>
      <slot>
        <template v-if="!embedded">
          <DataTableTabs />
          <DataTableToolbar>
            <template #extra-actions>
              <slot name="extra-actions" />
            </template>
          </DataTableToolbar>
          <TableFilterContainer placement="above-content" />
          <DataTableFilterIndicators />
          <DataTableBulkBar />
        </template>
        <DataTableGrid v-if="!embedded && list.viewMode.value === 'grid' && gridConfig" />
        <DataTable v-else :hide-pagination="embedded" />
      </slot>
    </TooltipProvider>

    <ActionModalHost v-if="ownsActionHost" :runner="tableActionRunner" />
  </div>
</template>
