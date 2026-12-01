<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Plus } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, provideActionRunner, useActionRunner } from '@/components/action'
import PageHeader from '@/components/PageHeader.vue'
import {
  DataTableRoot,
  SelectionColumn,
  useBulkActions,
  useResourceTable,
  type TableColumnInput,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useCan, useDataProvider } from '../composables/useResourceContext'
import { useResourceMutations } from '../composables/useResourceMutations'
import { useResourcePrefetch } from '../composables/useResourceQueries'
import { resourceKeys } from '../keys'
import { createResourceDeleteAction } from '../presets'
import type {
  AnyResourceDefinition,
  ResourceAction,
  ResourceListHelpers,
  ResourceOptimisticPatchInput,
  ResourceRecord,
  ResourceRuntimeContext,
} from '../types'
import ResourceFormModal from './ResourceFormModal.vue'
import ResourcePreviewSheet from './ResourcePreviewSheet.vue'

const { resource } = defineProps<{
  resource: AnyResourceDefinition
}>()

const { t, locale } = useI18n()
const dataProvider = useDataProvider()
const { can } = useCan()

const formOpen = shallowRef(false)
const editingRecord = shallowRef<ResourceRecord | null>(null)
const previewRecordId = shallowRef<string | null>(null)
const transitionUpdating = shallowRef(false)

const previewOpen = computed({
  get: () => Boolean(previewRecordId.value),
  set: (val: boolean) => {
    if (!val) {
      previewRecordId.value = null
    }
  },
})

const deps = resource.setup?.({
  listActive: computed(() => true),
  formActive: formOpen,
  showActive: previewOpen,
})

const mutations = useResourceMutations<ResourceRecord, unknown, object>({
  resource: resource.name,
  extraInvalidateKeys: resource.invalidateKeys,
  messages: () => ({
    created: resource.messages?.created?.(),
    updated: resource.messages?.updated?.(),
    deleted: resource.messages?.deleted?.(),
  }),
})

const hoverPrefetch = useResourcePrefetch(resource.name)

const actionRunner = provideActionRunner(useActionRunner<ResourceRecord>())

const canCreate = computed(() => Boolean(resource.form) && can(resource.name, 'create'))

function openCreate() {
  if (!canCreate.value) return
  editingRecord.value = null
  formOpen.value = true
}

function openEdit(item: ResourceRecord) {
  if (!resource.form || !can(resource.name, 'edit', item)) return
  editingRecord.value = item
  formOpen.value = true
}

function openPreview(id: string) {
  if (!resource.show) return
  previewRecordId.value = id
}

function checkPermission(action: ResourceAction, record?: ResourceRecord) {
  return can(resource.name, action, record)
}

const helpers: ResourceListHelpers<ResourceRecord, object> = {
  openCreate,
  openEdit,
  openPreview,
  confirmDelete: (item) => actionRunner.trigger(deleteAction, item),
  optimisticPatch: (input) => mutations.optimisticPatch(input),
  update: (id, data) => mutations.patchMutation.mutateAsync({ id, data }),
  runBulk: (actionKey, ids, executor) => bulk.runBatch(actionKey, ids, executor),
  bulkUpdate: (actionKey, ids, patch) =>
    bulk.runBatch(actionKey, ids, (id) =>
      dataProvider.update(resource.name, id, typeof patch === 'function' ? patch(id) : patch),
    ),
  bulkDelete: (ids) =>
    bulk.runBatch('delete', ids, (id) => dataProvider.deleteOne(resource.name, id)),
  can: checkPermission,
  dataProvider,
}

const runtimeCtx: ResourceRuntimeContext<ResourceRecord, object, unknown> = {
  t,
  locale,
  deps,
  helpers,
}

const bulkActions = computed(() => {
  if (!can(resource.name, 'bulk') || !resource.table.bulkActions) {
    return []
  }
  return resource.table.bulkActions(runtimeCtx)
})

const columns = computed<readonly TableColumnInput<ResourceRecord>[]>(() => {
  const cols = resource.table.columns(runtimeCtx) as readonly TableColumnInput<ResourceRecord>[]
  const wantsSelection = resource.table.enableRowSelection !== false && bulkActions.value.length > 0
  const hasSelection = cols.some(
    (col) => col instanceof SelectionColumn || ('id' in col && col.id === 'select'),
  )
  if (!wantsSelection || hasSelection) {
    return cols
  }
  return [SelectionColumn.make<ResourceRecord>(), ...cols]
})

const list = useResourceTable<ResourceRecord>({
  resource: resource.name,
  columns,
  buildListQueryKey: (params) => resourceKeys.list(resource.name, params),
  fetcher: (params, signal) => dataProvider.getList<ResourceRecord>(resource.name, params, signal),
  initialPageSize: resource.table.initialPageSize,
  initialSort: resource.table.initialSort,
  initialFilters: resource.table.initialFilters,
  initialPinning: resource.table.initialPinning,
  initialGrouping: resource.table.initialGrouping,
  defaultColumnOrder: resource.table.defaultColumnOrder,
  defaultDensity: resource.table.defaultDensity,
  defaultDeferFilters: resource.table.defaultDeferFilters,
  defaultViewMode: resource.table.defaultViewMode,
  defaultStriped: resource.table.defaultStriped,
  defaultGroupsOnly: resource.table.defaultGroupsOnly,
  enableRowSelection: resource.table.enableRowSelection,
  syncUrl: resource.table.syncUrl,
})

const deleteAction = createResourceDeleteAction<ResourceRecord>({
  resource,
  t,
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulk = useBulkActions({
  resource: resource.name,
  invalidate: mutations.invalidateAll,
  onCompleted: (summary) => {
    if (summary.succeededIds.length > 0) {
      list.pruneSelection(summary.succeededIds)
    }
  },
})

const tabs = computed(() => resource.table.tabs?.(runtimeCtx) ?? [])
const filters = computed(() => resource.table.filters?.(runtimeCtx) ?? [])
const groupingOptions = computed(() => resource.table.groupingOptions?.(runtimeCtx))
const gridConfig = computed(() => resource.table.gridConfig?.(runtimeCtx))
const exportColumns = computed(() => resource.table.exportColumns?.(runtimeCtx))
const emptyState = computed(() => resource.table.emptyState?.(runtimeCtx))

async function handleFormSubmit(payload: unknown, editingId?: string) {
  await mutations.submitRecord(payload as object, editingId)
}

async function handleShowOptimisticPatch(
  input: ResourceOptimisticPatchInput<ResourceRecord, object>,
): Promise<unknown> {
  transitionUpdating.value = true
  try {
    return await mutations.optimisticPatch(input)
  } finally {
    transitionUpdating.value = false
  }
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader :title="resource.meta.title()" :description="resource.meta.description?.() ?? ''">
      <template #actions>
        <slot
          name="header-actions"
          :open-create="openCreate"
          :can-create="canCreate"
          :helpers="helpers"
        />
        <Button v-if="canCreate" @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ resource.meta.createLabel?.() ?? t('actions.create') }}
        </Button>
      </template>
    </PageHeader>

    <slot name="above-table" :list="list" :helpers="helpers" />

    <DataTableRoot
      :list="list"
      :tabs="tabs"
      :filters="filters"
      :filters-layout="resource.table.filtersLayout"
      :grouping-options="groupingOptions"
      :grid-config="gridConfig"
      :bulk-actions="bulkActions"
      :bulk-pending="bulk.isRunning.value"
      :bulk-progress="bulk.progress.value"
      :export-columns="exportColumns"
      :export-filename="resource.table.exportFilename ?? resource.name"
      :empty-state="emptyState"
      :record-url="resource.table.recordUrl"
      :on-row-hover="
        resource.table.prefetchOnRowHover ? (row) => hoverPrefetch.prefetch(row.id) : undefined
      "
      :on-row-leave="resource.table.prefetchOnRowHover ? () => hoverPrefetch.cancel() : undefined"
      :search-placeholder="resource.meta.searchPlaceholder?.() ?? ''"
    >
      <template v-if="$slots['toolbar-extra']" #extra-actions>
        <slot name="toolbar-extra" :list="list" :helpers="helpers" />
      </template>
    </DataTableRoot>

    <slot name="below-table" :list="list" :helpers="helpers" />

    <ResourceFormModal
      v-if="resource.form"
      v-model:open="formOpen"
      :config="resource.form"
      :editing="editingRecord"
      :deps="deps"
      :on-submit-payload="handleFormSubmit"
    />

    <ResourcePreviewSheet
      v-if="resource.show"
      v-model:open="previewOpen"
      :resource="resource"
      :record-id="previewRecordId"
      :deps="deps"
      :updating="transitionUpdating"
      :on-optimistic-patch="handleShowOptimisticPatch"
      :can="checkPermission"
      :on-edit="openEdit"
      :on-delete="helpers.confirmDelete"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
