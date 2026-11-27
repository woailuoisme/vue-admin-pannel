import type { Component, Ref, ShallowRef } from 'vue'
import type { ColumnDef, SortingState } from '@tanstack/vue-table'
import type { z } from 'zod'
import type { ActionConfig } from '@/components/action'
import type { FormSchemaNode, FormValues } from '@/components/form'
import type { InfolistNode } from '@/components/infolist'
import type { OverlayOptions, OverlayPresentation } from '@/components/overlay'
import type {
  AdminTableFeatures,
  CsvColumnDef,
  FiltersLayout,
  TableBulkAction,
  TableEmptyStateConfig,
  TableFilterConfig,
  TableGridConfig,
  TableGroupingOption,
  TableTabConfig,
} from '@/components/table'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'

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
  groupKey: string
  group: () => string
  groupOrder?: number
  order?: number
  icon: Component
  label: () => string
  title: () => string
  description?: () => string
  searchPlaceholder?: () => string
  createLabel?: () => string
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
  ) => Promise<void>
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
  schema: (editing: TItem | null, ctx: ResourceFormContext<TDeps>) => FormSchemaNode<TForm>[]
  toFormValues: (editing: TItem | null, ctx: ResourceFormContext<TDeps>) => TForm
  toCreatePayload: (values: TForm, ctx: ResourceFormContext<TDeps>) => TCreate
  toUpdatePayload?: (values: TForm, editing: TItem, ctx: ResourceFormContext<TDeps>) => TPatch
  createTitle: () => string
  editTitle?: (editing: TItem) => string
  description?: () => string
  createSubmitLabel?: () => string
  updateSubmitLabel?: () => string
}

export interface ResourceShowContext<TDetail extends ResourceRecord, TPatch extends object> {
  t: ResourceTranslateFn
  locale: Ref<string>
  optimisticPatch: (input: ResourceOptimisticPatchInput<TDetail, TPatch>) => Promise<unknown>
  updating: Readonly<ShallowRef<boolean>>
  can: (action: ResourceAction, record?: TDetail) => boolean
}

export interface ResourceShowConfig<TDetail extends ResourceRecord, TPatch extends object> {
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
    ctx: ResourceShowContext<TDetail, TPatch>,
  ) => ActionConfig<TDetail>[]
  infolist: (
    record: TDetail,
    ctx: { t: ResourceTranslateFn; locale: Ref<string> },
  ) => InfolistNode<TDetail>[]
  infolistColumns?: 1 | 2 | 3
  extraComponent?: Component
  footerSummary?: (
    record: TDetail,
    ctx: { t: ResourceTranslateFn; locale: Ref<string> },
  ) => { label: string; value: string } | null
}

export interface ResourceTableConfig<TItem extends ResourceRecord, TPatch extends object, TDeps> {
  columns: (
    ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>,
    // eslint-disable-next-line typescript/no-explicit-any
  ) => ColumnDef<AdminTableFeatures, TItem, any>[]
  initialSort?: SortingState
  defaultColumnOrder?: readonly string[]
  defaultStriped?: boolean
  filtersLayout?: FiltersLayout
  tabs?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableTabConfig[]
  filters?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableFilterConfig[]
  groupingOptions?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableGroupingOption[]
  gridConfig?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableGridConfig<TItem>
  bulkActions?: (ctx: ResourceRuntimeContext<TItem, TPatch, TDeps>) => TableBulkAction[]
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
  endpoint?: string
  routes?: ResourceRouteConfig
  invalidateKeys?: readonly (readonly unknown[])[]
  meta: ResourceMetaConfig
  messages?: ResourceMessagesConfig
  deleteConfirm?: ResourceDeleteConfirmConfig<TItem>
  setup?: () => TDeps
  table: ResourceTableConfig<TItem, TPatch, TDeps>
  form?: ResourceFormConfig<TItem, TCreate, TPatch, TForm, TDeps>
  show?: ResourceShowConfig<TDetail, TPatch>
  globalSearch?: ResourceGlobalSearchConfig<TItem>
}

// eslint-disable-next-line typescript/no-explicit-any
export type AnyResourceDefinition = ResourceDefinition<any, any, any, any, any, any>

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
}
