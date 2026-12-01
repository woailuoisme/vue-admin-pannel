import type { Component, Ref, ShallowRef } from 'vue'
import type { ColumnPinningState, GroupingState, SortingState } from '@tanstack/vue-table'
import type { z } from 'zod'
import type { Action } from '@/components/action'
import type { FormSchemaInput, FormValues } from '@/components/form'
import type { InfolistNodeInput } from '@/components/infolist'
import type { OverlayOptions, OverlayPresentation } from '@/components/overlay'
import type {
  BulkAction,
  BulkExecutionSummary,
  CsvColumnDef,
  FiltersLayout,
  TableColumnInput,
  TableDensity,
  TableEmptyStateConfig,
  TableFilterInput,
  TableGridConfig,
  TableGroupingOption,
  TableTabInput,
  TableViewMode,
} from '@/components/table'
import type { FilterValue, ListQueryParams, PaginatedResponse } from '@/lib/api-types'

export interface ResourceRecord {
  id: string
}

export type ResourceAction = 'list' | 'show' | 'create' | 'edit' | 'delete' | 'bulk'

export type ResourceTranslateFn = (key: string, params?: Record<string, unknown>) => string

export interface DataProvider {
  getList: <T>(
    resource: string,
    params: ListQueryParams,
    signal?: AbortSignal,
  ) => Promise<PaginatedResponse<T>>
  getOne: <T>(resource: string, id: string, signal?: AbortSignal) => Promise<T>
  create: <T, TPayload = unknown>(resource: string, payload: TPayload) => Promise<T>
  update: <T, TPatch = unknown>(resource: string, id: string, data: TPatch) => Promise<T>
  deleteOne: (resource: string, id: string) => Promise<void>
}

export interface AccessControlProvider {
  can: (params: { resource: string; action: ResourceAction; record?: unknown }) => boolean
}

export interface ResourceRouteConfig {
  list: string
  show?: (id: string) => string
}

export interface ResourceMetaConfig {
  icon: Component
  label: () => string
  title: () => string
  description?: () => string
  searchPlaceholder?: () => string
  createLabel?: () => string
}

export interface ResourceMetaInputConfig {
  icon: Component
  label?: () => string
  title?: () => string
  description?: () => string
  searchPlaceholder?: () => string
  createLabel?: () => string
}

export interface ResourceSetupContext {
  listActive: Ref<boolean>
  formActive: Ref<boolean>
  showActive: Ref<boolean>
}

export interface ResourceMessagesConfig {
  created?: () => string
  updated?: () => string
  deleted?: () => string
}

export interface ResourceDeleteConfirmConfig<TItem> {
  title: () => string
  description: (item: TItem) => string
}

export interface ResourceGlobalSearchConfig<TItem> {
  groupLabel: () => string
  icon?: Component
  limit?: number
  monoTitle?: boolean
  getTitle: (item: TItem) => string
  getSubtitle?: (item: TItem) => string
  getTo: (item: TItem) => string
  getSearchValue?: (item: TItem) => string
}

export interface ResourceOptimisticPatchInput<TItem extends ResourceRecord, TPatch> {
  id: string
  data: TPatch
  /** 可选同步乐观展示字段（当列表项结构与 PATCH Payload 存在差异时） */
  optimisticFields?: Partial<TItem>
  successMessage?: string
  /** 传入反向恢复数据，成功后将在 Toast 上展示「撤销」按钮 */
  undoData?: TPatch
  undoOptimisticFields?: Partial<TItem>
  undoMessage?: string
}

export interface ResourceListHelpers<TItem extends ResourceRecord, TPatch extends object> {
  openCreate: () => void
  openEdit: (item: TItem) => void
  openPreview: (id: string) => void
  confirmDelete: (item: TItem) => void
  optimisticPatch: (input: ResourceOptimisticPatchInput<TItem, TPatch>) => Promise<TItem>
  update: (id: string, data: TPatch) => Promise<TItem>
  runBulk: (
    actionKey: string,
    ids: readonly string[],
    executor: (id: string) => Promise<unknown>,
  ) => Promise<BulkExecutionSummary>
  bulkUpdate: (
    actionKey: string,
    ids: readonly string[],
    patch: TPatch | ((id: string) => TPatch),
  ) => Promise<BulkExecutionSummary>
  bulkDelete: (ids: readonly string[]) => Promise<BulkExecutionSummary>
  can: (action: ResourceAction, record?: TItem) => boolean
  dataProvider: DataProvider
}

export interface ResourceRuntimeContext<
  TItem extends ResourceRecord,
  TPatch extends object,
  TDeps,
> {
  t: ResourceTranslateFn
  locale: Ref<string>
  deps: TDeps
  helpers: ResourceListHelpers<TItem, TPatch>
}

export interface ResourceFormContext<TDeps> {
  t: ResourceTranslateFn
  locale: Ref<string>
  deps: TDeps
}

export interface ResourceFormConfig<
  TItem extends ResourceRecord,
  TCreate,
  TPatch,
  TForm extends FormValues,
  TDeps,
> extends OverlayOptions {
  presentation?: OverlayPresentation
  /** 新建弹窗/抽屉的差异化覆盖层配置（可选，优先级高于基础配置） */
  createOverlay?: OverlayOptions
  /** 编辑弹窗/抽屉的差异化覆盖层配置（可选，优先级高于基础配置） */
  editOverlay?: OverlayOptions
  validationSchema?: z.ZodType<unknown>
  schema: (editing: TItem | null, ctx: ResourceFormContext<TDeps>) => FormSchemaInput<TForm>[]
  toFormValues: (editing: TItem | null, ctx: ResourceFormContext<TDeps>) => TForm
  toCreatePayload: (values: TForm, ctx: ResourceFormContext<TDeps>) => TCreate
  toUpdatePayload?: (values: TForm, editing: TItem, ctx: ResourceFormContext<TDeps>) => TPatch
  createTitle: () => string
  editTitle?: (editing: TItem) => string
  /** 是否允许编辑操作；仅创建型表单设为 false 时，详情页/列表页不显示编辑入口 */
  allowEdit?: boolean
  description?: () => string
  createSubmitLabel?: () => string
  updateSubmitLabel?: () => string
}

export interface ResourceShowContext<
  TDetail extends ResourceRecord,
  TPatch extends object,
  TDeps = unknown,
> {
  t: ResourceTranslateFn
  locale: Ref<string>
  deps: TDeps
  optimisticPatch: (input: ResourceOptimisticPatchInput<TDetail, TPatch>) => Promise<unknown>
  updating: Readonly<ShallowRef<boolean>>
  can: (action: ResourceAction, record?: TDetail) => boolean
}

export interface ResourceShowConfig<
  TDetail extends ResourceRecord,
  TPatch extends object,
  TDeps = unknown,
> {
  pageTitle: (record: TDetail | undefined, id: string) => string
  pageDescription?: () => string
  backToListLabel?: () => string
  cardTitle?: () => string
  cardDescription?: () => string
  previewTitle?: () => string
  previewDescription?: () => string
  /** 列表页快速预览容器配置，支持 sheet / dialog、size、fullscreen 与 responsive */
  previewOverlay?: OverlayOptions
  openDetailLabel?: () => string
  loadFailedTitle?: () => string
  loadFailedDesc?: () => string
  skeletonWithMap?: boolean
  skeletonRows?: number
  headerTitle: (record: TDetail) => string
  headerTitleMono?: boolean
  headerSubtitle?: (record: TDetail, ctx: { t: ResourceTranslateFn; locale: Ref<string> }) => string
  statusBadge?: (record: TDetail) => {
    label: string
    variant: 'default' | 'secondary' | 'outline' | 'destructive'
  }
  headerActions?: (
    record: TDetail,
    ctx: ResourceShowContext<TDetail, TPatch, TDeps>,
  ) => Action<TDetail>[]
  infolist: (
    record: TDetail,
    ctx: { t: ResourceTranslateFn; locale: Ref<string>; deps?: TDeps },
  ) => InfolistNodeInput<TDetail>[]
  infolistColumns?: 1 | 2 | 3
  extraComponent?: Component<{ record: TDetail }>
  footerSummary?: (
    record: TDetail,
    ctx: { t: ResourceTranslateFn; locale: Ref<string> },
  ) => { label: string; value: string } | null
}

export interface ResourceTableConfig<TItem extends ResourceRecord, TPatch extends object, TDeps> {
  columns: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => readonly TableColumnInput<TItem>[]
  initialPageSize?: number
  initialSort?: SortingState
  initialFilters?: Record<string, FilterValue>
  initialPinning?: ColumnPinningState
  initialGrouping?: GroupingState
  defaultColumnOrder?: readonly string[]
  defaultDensity?: TableDensity
  defaultDeferFilters?: boolean
  defaultViewMode?: TableViewMode
  defaultStriped?: boolean
  defaultGroupsOnly?: boolean
  enableRowSelection?: boolean
  syncUrl?: boolean
  filtersLayout?: FiltersLayout
  tabs?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableTabInput[]
  filters?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableFilterInput[]
  groupingOptions?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableGroupingOption[]
  gridConfig?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableGridConfig<TItem>
  bulkActions?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => BulkAction[]
  exportColumns?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => CsvColumnDef<TItem>[]
  exportFilename?: string
  emptyState?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableEmptyStateConfig
  recordUrl?: (row: TItem) => string | undefined
  prefetchOnRowHover?: boolean
}

export interface ResourceDefinition<
  TItem extends ResourceRecord,
  TDetail extends ResourceRecord = TItem,
  TCreate = Partial<TItem>,
  TPatch extends object = Partial<TItem>,
  TForm extends FormValues = FormValues,
  TDeps = undefined,
> {
  name: string
  /** 约定式国际化键前缀；配置后自动补齐 `nav.<prefix>` / `<prefix>.title` / `<prefix>.messages.*` 等默认文案 */
  i18nPrefix?: string
  endpoint?: string
  routes?: ResourceRouteConfig
  invalidateKeys?: readonly (readonly unknown[])[]
  meta: ResourceMetaInputConfig
  messages?: ResourceMessagesConfig
  deleteConfirm?: ResourceDeleteConfirmConfig<TItem>
  setup?: (ctx?: ResourceSetupContext) => TDeps
  table: ResourceTableConfig<TItem, TPatch, TDeps>
  form?: ResourceFormConfig<TItem, TCreate, TPatch, TForm, TDeps>
  show?: ResourceShowConfig<TDetail, TPatch, TDeps>
  globalSearch?: ResourceGlobalSearchConfig<TItem>
}

// eslint-disable-next-line typescript/no-explicit-any
export type AnyResourceDefinition = ResolvedResourceDefinition<any, any, any, any, any, any>

export interface ResolvedResourceDefinition<
  TItem extends ResourceRecord = ResourceRecord,
  TDetail extends ResourceRecord = TItem,
  TCreate = Partial<TItem>,
  TPatch extends object = Partial<TItem>,
  TForm extends FormValues = FormValues,
  TDeps = undefined,
> extends ResourceDefinition<TItem, TDetail, TCreate, TPatch, TForm, TDeps> {
  endpoint: string
  routes: ResourceRouteConfig
  meta: ResourceMetaConfig
}
