<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ArrowLeft } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import DetailSkeleton from '@/components/feedback/DetailSkeleton.vue'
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
import ResourceErrorAlert from './ResourceErrorAlert.vue'
import ResourceShowView from './ResourceShowView.vue'

const props = defineProps<{
  resource: AnyResourceDefinition
  id: string
}>()

const { t } = useI18n()
const { can } = useCan()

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

const updating = shallowRef(false)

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
  <div class="flex flex-col gap-6">
    <PageHeader
      :title="showConfig.pageTitle(detailState.data.value, id)"
      :description="showConfig.pageDescription?.() ?? ''"
    >
      <template #actions>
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

    <ResourceErrorAlert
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
          :updating="updating"
          :on-optimistic-patch="handleOptimisticPatch"
          :can="checkPermission"
        />
      </CardContent>
    </Card>
  </div>
</template>
