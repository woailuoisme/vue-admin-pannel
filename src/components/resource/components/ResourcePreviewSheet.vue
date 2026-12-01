<script setup lang="ts">
import { computed } from 'vue'
import { ExternalLink, Pencil, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import { AdaptiveOverlay, resolveOverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { useResourceDetailController } from '../composables/useResourceDetailController'
import type {
  AnyResourceDefinition,
  ResourceAction,
  ResourceOptimisticPatchInput,
  ResourceRecord,
} from '../types'
import ResourceShowView from './ResourceShowView.vue'

const open = defineModel<boolean>('open', { default: false })

const {
  resource,
  recordId,
  deps,
  updating = false,
  onOptimisticPatch,
  can,
  onEdit,
  onDelete,
} = defineProps<{
  resource: AnyResourceDefinition
  recordId: string | null
  deps?: unknown
  updating?: boolean
  onOptimisticPatch: (
    input: ResourceOptimisticPatchInput<ResourceRecord, object>,
  ) => Promise<unknown>
  can: (action: ResourceAction, record?: ResourceRecord) => boolean
  onEdit?: (record: ResourceRecord) => void
  onDelete?: (record: ResourceRecord) => void
}>()

const { t } = useI18n()

const { showConfig, detailState, canEdit, canDelete, showUrl } = useResourceDetailController({
  resource: () => resource,
  id: () => recordId,
  enabled: () => Boolean(open.value && recordId),
  can,
  allowEdit: () => Boolean(onEdit),
  allowDelete: () => Boolean(onDelete),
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
    <ErrorAlert
      v-else-if="detailState.isError.value"
      :title="showConfig.loadFailedTitle?.()"
      :description="detailState.error.value?.message || showConfig.loadFailedDesc?.()"
      @retry="detailState.refetch()"
    />
    <ResourceShowView
      v-else-if="detailState.data.value"
      :record="detailState.data.value"
      :config="showConfig"
      :deps="deps"
      :updating="updating"
      :on-optimistic-patch="onOptimisticPatch"
      :can="can"
    />

    <template v-if="recordId && (showUrl || canEdit || canDelete)" #footer="{ requestClose }">
      <div class="flex flex-wrap items-center justify-end gap-2">
        <Button
          v-if="canDelete && detailState.data.value"
          variant="destructive"
          @click="
            () => {
              const target = detailState.data.value
              requestClose()
              if (target) onDelete?.(target)
            }
          "
        >
          <Trash2 data-icon="inline-start" />
          {{ t('actions.delete') }}
        </Button>
        <Button
          v-if="canEdit && detailState.data.value"
          variant="outline"
          @click="
            () => {
              const target = detailState.data.value
              requestClose()
              if (target) onEdit?.(target)
            }
          "
        >
          <Pencil data-icon="inline-start" />
          {{ t('actions.edit') }}
        </Button>
        <Button v-if="showUrl" variant="outline" as-child @click="requestClose">
          <RouterLink :to="showUrl">
            <ExternalLink data-icon="inline-start" />
            {{ showConfig.openDetailLabel?.() ?? t('actions.view') }}
          </RouterLink>
        </Button>
      </div>
    </template>
  </AdaptiveOverlay>
</template>
