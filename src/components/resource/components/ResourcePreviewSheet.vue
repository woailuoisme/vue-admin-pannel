<script setup lang="ts">
import { computed } from 'vue'
import { ExternalLink } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import DetailSkeleton from '@/components/feedback/DetailSkeleton.vue'
import { AdaptiveOverlay, resolveOverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { useResourceOne } from '../composables/useResourceQueries'
import type {
  AnyResourceDefinition,
  ResourceAction,
  ResourceOptimisticPatchInput,
  ResourceRecord,
} from '../types'
import ResourceErrorAlert from './ResourceErrorAlert.vue'
import ResourceShowView from './ResourceShowView.vue'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  resource: AnyResourceDefinition
  recordId: string | null
  updating?: boolean
  onOptimisticPatch: (
    input: ResourceOptimisticPatchInput<ResourceRecord, object>,
  ) => Promise<unknown>
  can: (action: ResourceAction, record?: ResourceRecord) => boolean
}>()

const { t } = useI18n()

const showConfig = computed(() => props.resource.show!)
const detailState = useResourceOne<ResourceRecord>({
  resource: props.resource.name,
  id: () => props.recordId,
  enabled: () => Boolean(open.value && props.recordId),
})

const showUrl = computed(() => {
  if (!props.recordId) return undefined
  return (
    props.resource.routes?.show?.(props.recordId) ?? `/${props.resource.name}/${props.recordId}`
  )
})

const previewOverlayOptions = computed(() =>
  resolveOverlayOptions(showConfig.value.previewOverlay, undefined, {
    presentation: 'sheet',
    size: 'xl',
    fullscreen: 'toggle',
    scrollable: 'body',
    responsive: 'drawer',
  }),
)
</script>

<template>
  <AdaptiveOverlay
    v-model:open="open"
    :title="showConfig.previewTitle?.() ?? resource.meta.title()"
    :description="showConfig.previewDescription?.()"
    :options="previewOverlayOptions"
  >
    <DetailSkeleton
      v-if="detailState.showSkeleton.value"
      :with-map="Boolean(showConfig.skeletonWithMap)"
      :rows="showConfig.skeletonRows ?? 3"
    />
    <ResourceErrorAlert
      v-else-if="detailState.isError.value"
      :title="showConfig.loadFailedTitle?.()"
      :description="detailState.error.value?.message || showConfig.loadFailedDesc?.()"
      @retry="detailState.refetch()"
    />
    <ResourceShowView
      v-else-if="detailState.data.value"
      :record="detailState.data.value"
      :config="showConfig"
      :updating="updating"
      :on-optimistic-patch="onOptimisticPatch"
      :can="can"
    />

    <template v-if="recordId && showUrl" #footer="{ requestClose }">
      <Button variant="outline" as-child @click="requestClose">
        <RouterLink :to="showUrl">
          <ExternalLink data-icon="inline-start" />
          {{ showConfig.openDetailLabel?.() ?? t('actions.view') }}
        </RouterLink>
      </Button>
    </template>
  </AdaptiveOverlay>
</template>
