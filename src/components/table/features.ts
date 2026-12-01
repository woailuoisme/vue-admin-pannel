import {
  aggregationFn_count,
  aggregationFn_extent,
  aggregationFn_mean,
  aggregationFn_sum,
  columnGroupingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createGroupedRowModel,
  createTableHook,
  rowAggregationFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/vue-table'

export const adminTableFeatures = tableFeatures({
  rowPaginationFeature,
  rowSortingFeature,
  columnVisibilityFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnResizingFeature,
  rowSelectionFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowAggregationFeature,
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  aggregationFns: {
    sum: aggregationFn_sum,
    mean: aggregationFn_mean,
    extent: aggregationFn_extent,
    count: aggregationFn_count,
  },
})

export type AdminTableFeatures = typeof adminTableFeatures

export const adminTableHook = createTableHook({
  features: adminTableFeatures,
  columnResizeMode: 'onChange',
  groupedColumnMode: false,
})

export const {
  useAppTable,
  createAppColumnHelper,
  useTableContext: useAppTableContext,
} = adminTableHook
