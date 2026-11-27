<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { ColumnDef } from '@tanstack/vue-table'
import { Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, defineAction, useActionRunner } from '@/components/action'
import PageHeader from '@/components/PageHeader.vue'
import {
  DataTableRoot,
  useBulkActions,
  useResourceTable,
  type AdminTableFeatures,
} from '@/components/table'
import { Button } from '@/components/ui/button'
import { useCan, useDataProvider } from '../composables/useResourceContext'
import { useResourceMutations } from '../composables/useResourceMutations'
import { useResourcePrefetch } from '../composables/useResourceQueries'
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

const props = defineProps<{
  resource: AnyResourceDefinition
}>()

const { t, locale } = useI18n()
const dataProvider = useDataProvider()
const { can } = useCan()

const deps = props.resource.setup?.()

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

const mutations = useResourceMutations<ResourceRecord, unknown, object>({
  resource: props.resource.name,
  extraInvalidateKeys: props.resource.invalidateKeys,
  messages: () => ({
    created: props.resource.messages?.created?.(),
    updated: props.resource.messages?.updated?.(),
    deleted: props.resource.messages?.deleted?.(),
  }),
})

const hoverPrefetch = useResourcePrefetch(props.resource.name)

const actionRunner = useActionRunner<ResourceRecord>()

const canCreate = computed(() => Boolean(props.resource.form) && can(props.resource.name, 'create'))

function openCreate() {
  if (!canCreate.value) return
  editingRecord.value = null
  formOpen.value = true
}

function openEdit(item: ResourceRecord) {
  if (!props.resource.form || !can(props.resource.name, 'edit', item)) return
  editingRecord.value = item
  formOpen.value = true
}

function openPreview(id: string) {
  if (!props.resource.show) return
  previewRecordId.value = id
}

function checkPermission(action: ResourceAction, record?: ResourceRecord) {
  return can(props.resource.name, action, record)
}

const helpers: ResourceListHelpers<ResourceRecord, object> = {
  openCreate,
  openEdit,
  openPreview,
  confirmDelete: (item) => actionRunner.trigger(deleteAction, item),
  optimisticPatch: (input) => mutations.optimisticPatch(input),
  update: (id, data) => mutations.patchMutation.mutateAsync({ id, data }),
  runBulk: async (actionKey, ids, executor) => {
    await bulk.runBatch(actionKey, ids, executor)
  },
  can: checkPermission,
  dataProvider,
}

const runtimeCtx: ResourceRuntimeContext<ResourceRecord, object, unknown> = {
  t,
  locale,
  deps,
  helpers,
}

// eslint-disable-next-line typescript/no-explicit-any
const columns = computed<ColumnDef<AdminTableFeatures, ResourceRecord, any>[]>(
  // eslint-disable-next-line typescript/no-explicit-any
  () =>
    props.resource.table.columns(runtimeCtx) as ColumnDef<
      AdminTableFeatures,
      ResourceRecord,
      any
    >[],
)

const list = useResourceTable<ResourceRecord>({
  resource: props.resource.name,
  columns,
  fetcher: (params, signal) =>
    dataProvider.getList<ResourceRecord>(props.resource.name, params, signal),
  initialSort: props.resource.table.initialSort,
  defaultColumnOrder: props.resource.table.defaultColumnOrder,
  defaultStriped: props.resource.table.defaultStriped,
})

const deleteAction = defineAction<ResourceRecord>({
  key: 'delete',
  label: () => t('actions.delete'),
  icon: Trash2,
  variant: 'destructive',
  requiresConfirmation: true,
  confirmTitle: () => props.resource.deleteConfirm?.title() ?? t('actions.delete'),
  confirmDescription: (item) => props.resource.deleteConfirm?.description(item) ?? item.id,
  handler: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    list.pruneSelection([item.id])
  },
})

const bulk = useBulkActions({
  resource: props.resource.name,
  extraInvalidateKeys: props.resource.invalidateKeys,
  onCompleted: () => list.clearSelection(),
})

const tabs = computed(() => props.resource.table.tabs?.(runtimeCtx) ?? [])
const filters = computed(() => props.resource.table.filters?.(runtimeCtx) ?? [])
const groupingOptions = computed(() => props.resource.table.groupingOptions?.(runtimeCtx))
const gridConfig = computed(() => props.resource.table.gridConfig?.(runtimeCtx))
const bulkActions = computed(() => {
  if (!can(props.resource.name, 'bulk') || !props.resource.table.bulkActions) {
    return []
  }
  return props.resource.table.bulkActions(runtimeCtx)
})
const exportColumns = computed(() => props.resource.table.exportColumns?.(runtimeCtx))
const emptyState = computed(() => props.resource.table.emptyState?.(runtimeCtx))

async function handleFormSubmit(payload: unknown, editingId?: string) {
  if (editingId) {
    await mutations.patchMutation.mutateAsync({ id: editingId, data: payload as object })
  } else {
    await mutations.createMutation.mutateAsync(payload)
  }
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
      <template v-if="canCreate" #actions>
        <Button @click="openCreate">
          <Plus data-icon="inline-start" />
          {{ resource.meta.createLabel?.() ?? t('actions.create') }}
        </Button>
      </template>
    </PageHeader>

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
    />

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
      :updating="transitionUpdating"
      :on-optimistic-patch="handleShowOptimisticPatch"
      :can="checkPermission"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
