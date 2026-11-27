export { default as ResourceFormModal } from './components/ResourceFormModal.vue'
export { default as ResourceListPage } from './components/ResourceListPage.vue'
export { default as ResourcePreviewSheet } from './components/ResourcePreviewSheet.vue'
export { default as ResourceShowPage } from './components/ResourceShowPage.vue'
export { default as ResourceShowView } from './components/ResourceShowView.vue'
export {
  useCan,
  useDataProvider,
  useResource,
  useResourceNavigation,
  useResourcePluginContext,
  useResourceRegistry,
  type ResourceNavGroup,
  type ResourceNavItem,
} from './composables/useResourceContext'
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
  ResourceOptimisticPatchInput,
  ResourceRecord,
  ResourceRouteConfig,
  ResourceRuntimeContext,
  ResourceShowConfig,
  ResourceShowContext,
  ResourceTableConfig,
  ResourceTranslateFn,
} from './types'
