export {
  buildColumnMeta,
  copyTextWithToast,
  createAccessorColumn,
  wrapCellContent,
  type CommonColumnOptions,
  type CopyableMode,
  type CopyableOption,
  type DescriptionOption,
  type LeadingAvatarOption,
  type StatusDotTone,
} from './columns/cell-wrapper'
export {
  colorColumn,
  iconColumn,
  imageColumn,
  textColumn,
  type ColorColumnOptions,
  type IconColumnOptions,
  type ImageColumnOptions,
  type TextColumnBadgeOptions,
  type TextColumnOptions,
} from './columns/display'
export {
  dateTimeColumn,
  indexColumn,
  moneyColumn,
  progressColumn,
  type DateTimeColumnOptions,
  type IndexColumnOptions,
  type MoneyColumnOptions,
  type ProgressColumnOptions,
} from './columns/domain'
export {
  checkboxColumn,
  selectColumn,
  textInputColumn,
  toggleColumn,
  type CheckboxColumnOptions,
  type SelectColumnOptions,
  type TextInputColumnOptions,
  type ToggleColumnOptions,
} from './columns/editable'
export {
  actionsColumn,
  createActionsColumn,
  createSelectionColumn,
  customColumn,
  selectionColumn,
  type CustomColumnOptions,
} from './columns/structural'

export { useBulkActions, type UseBulkActionsOptions } from './composables/useBulkActions'
export { useConfirmDelete } from './composables/useConfirmDelete'
export {
  adminTableFeatures,
  useResourceTable,
  type AdminTableFeatures,
  type UseResourceTableOptions,
  type UseResourceTableReturn,
} from './composables/useResourceTable'
export {
  useTablePreferences,
  type TablePreferencesState,
  type UseTablePreferencesOptions,
} from './composables/useTablePreferences'
export {
  parseTableQuery,
  useUrlQuerySync,
  type UrlQuerySyncOptions,
} from './composables/useUrlQuerySync'
export { provideDataTableContext, useDataTableContext, type DataTableContext } from './context'

export {
  applyQueryBuilderRules,
  cloneFilterMap,
  countFilterActiveItems,
  extractQueryBuilderRules,
  getOperatorsForConstraint,
  isSelectFilter,
  isTernaryFilter,
  parseTernaryChoice,
  serializeQueryRule,
  serializeTernaryChoice,
  type QueryOperatorDef,
  type TernaryChoice,
} from './filters/filter-state'
export { default as TableFilterContainer } from './filters/TableFilterContainer.vue'
export { default as TableFilterPanel } from './filters/TableFilterPanel.vue'
export { default as TableQueryBuilder } from './filters/TableQueryBuilder.vue'
export { default as TableSelectFilter } from './filters/TableSelectFilter.vue'
export { default as TableTernaryFilter } from './filters/TableTernaryFilter.vue'
export { useFilterDraft } from './filters/useFilterDraft'

export type {
  CsvColumnDef,
  CustomFilterConfig,
  CustomFilterRenderContext,
  FacetFilterConfig,
  FilterOption,
  FiltersLayout,
  QueryBuilderConstraint,
  QueryBuilderFilterConfig,
  QueryBuilderRule,
  QueryConstraintType,
  RowActionItem,
  SelectFilterConfig,
  ServerFetcher,
  SummaryType,
  TableBulkAction,
  TableColumnMeta,
  TableDensity,
  TableEmptyAction,
  TableEmptyStateConfig,
  TableFilterConfig,
  TableGridConfig,
  TableGridField,
  TableGroupingOption,
  TableSummarizerConfig,
  TableTabConfig,
  TableViewMode,
} from './types'
export { executeClientQuery } from './utils/client-engine'
export { exportRowsToCsv, serializeRowsToCsv } from './utils/csv'
export { computeSummaryValue, formatSummaryValue, type SummaryResult } from './utils/summary'

export { default as DataTable } from './components/DataTable.vue'
export { default as DataTableBulkBar } from './components/DataTableBulkBar.vue'
export { default as DataTableColumnHeader } from './components/DataTableColumnHeader.vue'
export { default as DataTableEmptyState } from './components/DataTableEmptyState.vue'
export { default as DataTableFilterIndicators } from './components/DataTableFilterIndicators.vue'
export { default as DataTableGrid } from './components/DataTableGrid.vue'
export { default as DataTablePagination } from './components/DataTablePagination.vue'
export { default as DataTableRoot } from './components/DataTableRoot.vue'
export { default as DataTableSummaryRow } from './components/DataTableSummaryRow.vue'
export { default as DataTableTabs } from './components/DataTableTabs.vue'
export { default as DataTableToolbar } from './components/DataTableToolbar.vue'
