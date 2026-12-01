export { default as ResourceFormModal } from './components/ResourceFormModal.vue'
export { default as ResourceListPage } from './components/ResourceListPage.vue'
export { default as ResourcePreviewSheet } from './components/ResourcePreviewSheet.vue'
export { default as ResourceShowPage } from './components/ResourceShowPage.vue'
export { default as ResourceShowView } from './components/ResourceShowView.vue'
export {
  useCan,
  useDataProvider,
  useResource,
  useResourcePluginContext,
  useResourceRegistry,
} from './composables/useResourceContext'
export {
  useResourceDetailController,
  type UseResourceDetailControllerOptions,
} from './composables/useResourceDetailController'
export {
  useResourceGlobalSearch,
  type GlobalSearchGroupResult,
  type GlobalSearchItemResult,
} from './composables/useResourceGlobalSearch'
export {
  useResourceMutations,
  type ResourceMutationMessages,
  type UseResourceMutationsOptions,
} from './composables/useResourceMutations'
export {
  useResourceOne,
  useResourcePrefetch,
  useResourceSelect,
  type UseResourceOneOptions,
  type UseResourceSelectOptions,
} from './composables/useResourceQueries'
export { defineResource } from './defineResource'
export { resourceKeys } from './keys'
export {
  resourceDetailQueryOptions,
  resourceListQueryOptions,
  resourceSelectQueryOptions,
  tryUseQueryClient,
} from './queries'
export {
  createResourceDeleteAction,
  resourceBulkDeleteAction,
  resourceBulkPatchAction,
  resourceCreateEmptyState,
  resourceDeleteAction,
  resourceEditAction,
  resourcePreviewAction,
  resourceViewAction,
  type ResourceBulkPatchActionOptions,
  type ResourceDeleteActionOptions,
} from './presets'
export {
  createResourcePlugin,
  provideResourceContext,
  RESOURCE_CONTEXT_KEY,
  type CreateResourcePluginOptions,
  type ResourcePluginContext,
} from './plugin'
export { createRestDataProvider, type RestHttpClient } from './restDataProvider'
export type {
  OverlayOptions,
  OverlayPresentation,
  OverlaySide,
  OverlaySize,
} from '@/components/overlay'
export type {
  AccessControlProvider,
  AnyResourceDefinition,
  DataProvider,
  ResolvedResourceDefinition,
  ResourceAction,
  ResourceDefinition,
  ResourceDeleteConfirmConfig,
  ResourceFormConfig,
  ResourceFormContext,
  ResourceGlobalSearchConfig,
  ResourceListHelpers,
  ResourceMessagesConfig,
  ResourceMetaConfig,
  ResourceMetaInputConfig,
  ResourceOptimisticPatchInput,
  ResourceRecord,
  ResourceRouteConfig,
  ResourceRuntimeContext,
  ResourceSetupContext,
  ResourceShowConfig,
  ResourceShowContext,
  ResourceTableConfig,
  ResourceTranslateFn,
} from './types'
