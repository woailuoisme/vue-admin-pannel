<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ArrowLeft, Pencil, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { ActionModalHost, provideActionRunner, useActionRunner } from '@/components/action'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import PageHeader from '@/components/PageHeader.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useCan } from '../composables/useResourceContext'
import { useResourceDetailController } from '../composables/useResourceDetailController'
import { useResourceMutations } from '../composables/useResourceMutations'
import { createResourceDeleteAction } from '../presets'
import type {
  AnyResourceDefinition,
  ResourceAction,
  ResourceOptimisticPatchInput,
  ResourceRecord,
} from '../types'
import ResourceFormModal from './ResourceFormModal.vue'
import ResourceShowView from './ResourceShowView.vue'

const { resource, id } = defineProps<{
  resource: AnyResourceDefinition
  id: string
}>()

const { t } = useI18n()
const router = useRouter()
const { can } = useCan()

const editOpen = shallowRef(false)
const updating = shallowRef(false)
const deps = resource.setup?.({
  listActive: computed(() => false),
  formActive: editOpen,
  showActive: computed(() => true),
})

function checkPermission(action: ResourceAction, record?: ResourceRecord) {
  return can(resource.name, action, record)
}

const { showConfig, detailState, canEdit, canDelete } = useResourceDetailController({
  resource: () => resource,
  id: () => id,
  can: checkPermission,
})

const listPath = computed(() => resource.routes?.list ?? `/${resource.name}`)

const mutations = useResourceMutations<ResourceRecord, Record<string, unknown>, object>({
  resource: resource.name,
  extraInvalidateKeys: resource.invalidateKeys,
  messages: () => ({
    created: resource.messages?.created?.(),
    updated: resource.messages?.updated?.(),
    deleted: resource.messages?.deleted?.(),
  }),
})

const actionRunner = provideActionRunner(useActionRunner<ResourceRecord>())

watch(
  () => id,
  () => {
    editOpen.value = false
    updating.value = false
    actionRunner.reset()
  },
)

const deleteAction = createResourceDeleteAction<ResourceRecord>({
  resource,
  t,
  onDelete: async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    await router.push(listPath.value)
  },
})

async function handleEditSubmit(payload: unknown, editingId?: string) {
  if (!editingId) return
  await mutations.submitRecord(payload as object, editingId)
}

async function handleOptimisticPatch(
  input: ResourceOptimisticPatchInput<ResourceRecord, object>,
): Promise<unknown> {
  updating.value = true
  try {
    return await mutations.optimisticPatch(input)
  } finally {
    updating.value = false
  }
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader
      :title="showConfig.pageTitle(detailState.data.value, id)"
      :description="showConfig.pageDescription?.() ?? ''"
    >
      <template #actions>
        <Button v-if="canEdit" variant="outline" @click="editOpen = true">
          <Pencil data-icon="inline-start" />
          {{ t('actions.edit') }}
        </Button>
        <Button
          v-if="canDelete && detailState.data.value"
          variant="destructive"
          @click="actionRunner.trigger(deleteAction, detailState.data.value)"
        >
          <Trash2 data-icon="inline-start" />
          {{ t('actions.delete') }}
        </Button>
        <Button variant="outline" as-child>
          <RouterLink :to="listPath">
            <ArrowLeft data-icon="inline-start" />
            {{ showConfig.backToListLabel?.() ?? t('actions.back') }}
          </RouterLink>
        </Button>
      </template>
    </PageHeader>

    <Card v-if="detailState.showSkeleton.value">
      <CardContent class="pt-6">
        <DetailSkeleton
          :with-map="Boolean(showConfig.skeletonWithMap)"
          :rows="showConfig.skeletonRows ?? 4"
        />
      </CardContent>
    </Card>

    <ErrorAlert
      v-else-if="detailState.isError.value"
      :title="showConfig.loadFailedTitle?.()"
      :description="detailState.error.value?.message || showConfig.loadFailedDesc?.()"
      @retry="detailState.refetch()"
    />

    <Card v-else-if="detailState.data.value">
      <CardHeader v-if="showConfig.cardTitle || showConfig.cardDescription">
        <CardTitle v-if="showConfig.cardTitle">{{ showConfig.cardTitle() }}</CardTitle>
        <CardDescription v-if="showConfig.cardDescription">
          {{ showConfig.cardDescription() }}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResourceShowView
          :record="detailState.data.value"
          :config="showConfig"
          :deps="deps"
          :updating="updating"
          :on-optimistic-patch="handleOptimisticPatch"
          :can="checkPermission"
        />
      </CardContent>
    </Card>

    <ResourceFormModal
      v-if="resource.form && detailState.data.value"
      v-model:open="editOpen"
      :config="resource.form"
      :editing="detailState.data.value"
      :deps="deps"
      :on-submit-payload="handleEditSubmit"
    />

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
