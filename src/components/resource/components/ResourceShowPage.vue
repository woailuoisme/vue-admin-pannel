<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ArrowLeft, Pencil, Trash2 } from '@lucide/vue'
import { RouterLink, useRouter } from 'vue-router'
import { ActionModalHost } from '@/components/action'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import PageHeader from '@/components/PageHeader.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useResourceDetailController } from '../composables/useResourceDetailController'
import { useResourcePageRuntime } from '../composables/useResourcePageRuntime'
import type { AnyResourceDefinition } from '../types'
import ResourceFormModal from './ResourceFormModal.vue'
import ResourceShowView from './ResourceShowView.vue'

const { resource, id } = defineProps<{
  resource: AnyResourceDefinition
  id: string
}>()

const router = useRouter()

const editOpen = shallowRef(false)
const listActive = computed(() => false)
const showActive = computed(() => true)

const { t, deps, checkPermission, mutations, actionRunner, deleteAction } = useResourcePageRuntime({
  resource: () => resource,
  listActive,
  formActive: editOpen,
  showActive,
  onDeleted: async () => {
    await router.push(listPath.value)
  },
})

const { showConfig, detailState, canEdit, canDelete } = useResourceDetailController({
  resource: () => resource,
  id: () => id,
  can: checkPermission,
})

const listPath = computed(() => resource.routes?.list ?? `/${resource.name}`)

watch(
  () => id,
  () => {
    editOpen.value = false
    actionRunner.reset()
  },
)

async function handleEditSubmit(payload: unknown, editingId?: string) {
  if (!editingId) return
  await mutations.submitRecord(payload as object, editingId)
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <PageHeader
      :title="showConfig.pageTitle(detailState.data.value, id)"
      :description="showConfig.pageDescription?.() ?? ''"
    >
      <template #actions>
        <Button v-if="canEdit" type="button" variant="outline" @click="editOpen = true">
          <Pencil data-icon="inline-start" />
          {{ t('actions.edit') }}
        </Button>
        <Button
          v-if="canDelete && detailState.data.value"
          type="button"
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
        <DetailSkeleton :with-map="Boolean(showConfig.skeletonWithMap)" :rows="showConfig.skeletonRows ?? 4" />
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
        <ResourceShowView :record="detailState.data.value" :config="showConfig" />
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
