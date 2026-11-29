<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ArrowLeft, Pencil, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { Action, ActionModalHost, useActionRunner } from '@/components/action'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import PageHeader from '@/components/PageHeader.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useCan } from '../composables/useResourceContext'
import { useResourceMutations } from '../composables/useResourceMutations'
import { useResourceOne } from '../composables/useResourceQueries'
import type {
  AnyResourceDefinition,
  ResourceAction,
  ResourceOptimisticPatchInput,
  ResourceRecord,
} from '../types'
import ResourceFormModal from './ResourceFormModal.vue'
import ResourceShowView from './ResourceShowView.vue'

const props = defineProps<{
  resource: AnyResourceDefinition
  id: string
}>()

const { t } = useI18n()
const router = useRouter()
const { can } = useCan()
const deps = props.resource.setup?.()

const showConfig = computed(() => props.resource.show!)
const listPath = computed(() => props.resource.routes?.list ?? `/${props.resource.name}`)

const detailState = useResourceOne<ResourceRecord>({
  resource: props.resource.name,
  id: () => props.id,
})

const mutations = useResourceMutations<ResourceRecord, Record<string, unknown>, object>({
  resource: props.resource.name,
  extraInvalidateKeys: props.resource.invalidateKeys,
  messages: () => ({
    created: props.resource.messages?.created?.(),
    updated: props.resource.messages?.updated?.(),
    deleted: props.resource.messages?.deleted?.(),
  }),
})

const formMutations = useResourceMutations<ResourceRecord, Record<string, unknown>, object>({
  resource: props.resource.name,
  extraInvalidateKeys: props.resource.invalidateKeys,
  suppressValidationToast: true,
  messages: () => ({
    created: props.resource.messages?.created?.(),
    updated: props.resource.messages?.updated?.(),
    deleted: props.resource.messages?.deleted?.(),
  }),
})

const editOpen = shallowRef(false)
const updating = shallowRef(false)
const actionRunner = useActionRunner<ResourceRecord>()

watch(
  () => props.id,
  () => {
    editOpen.value = false
    updating.value = false
  },
)

const canEdit = computed(
  () =>
    Boolean(
      props.resource.form && props.resource.form.allowEdit !== false && detailState.data.value,
    ) && can(props.resource.name, 'edit', detailState.data.value),
)

const canDelete = computed(
  () =>
    Boolean(detailState.data.value) && can(props.resource.name, 'delete', detailState.data.value),
)

const deleteAction = Action.make<ResourceRecord>('delete')
  .label(() => t('actions.delete'))
  .icon(Trash2)
  .variant('destructive')
  .requiresConfirmation()
  .confirmTitle(() => props.resource.deleteConfirm?.title() ?? t('actions.delete'))
  .confirmDescription((item) => props.resource.deleteConfirm?.description(item) ?? item.id)
  .handler(async (item) => {
    await mutations.deleteMutation.mutateAsync(item.id)
    await router.push(listPath.value)
  })

async function handleEditSubmit(payload: unknown, editingId?: string) {
  if (!editingId) return
  await formMutations.patchMutation.mutateAsync({
    id: editingId,
    data: payload as object,
  })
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

function checkPermission(action: ResourceAction, record?: ResourceRecord) {
  return can(props.resource.name, action, record)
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
