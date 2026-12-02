<script setup lang="ts">
import { computed } from 'vue'
import { useEventListener } from '@vueuse/core'
import { ChevronDown, ChevronUp, ExternalLink, Pencil, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import { AdaptiveOverlay, resolveOverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { hasOpenFloatingOverlay, isEditableElement } from '@/lib/dom'
import { tryUseResourceShowScope } from '../composables/useResourceContext'
import { useResourceDetailController } from '../composables/useResourceDetailController'
import type { AnyResourceDefinition, ResourceAction, ResourceOptimisticPatchInput, ResourceRecord } from '../types'
import ResourceShowView from './ResourceShowView.vue'

const open = defineModel<boolean>('open', { default: false })
const recordId = defineModel<string | null>('recordId', { default: null })

const {
  resource,
  recordIds = undefined,
  deps,
  updating = false,
  onOptimisticPatch,
  can,
  onEdit,
  onDelete,
} = defineProps<{
  resource: AnyResourceDefinition
  recordIds?: readonly string[]
  deps?: unknown
  updating?: boolean
  onOptimisticPatch?: (input: ResourceOptimisticPatchInput<ResourceRecord, object>) => Promise<unknown>
  can?: (action: ResourceAction, record?: ResourceRecord) => boolean
  onEdit?: (record: ResourceRecord) => void
  onDelete?: (record: ResourceRecord) => void
}>()

const { t } = useI18n()
const showScope = tryUseResourceShowScope()
const resolvedCan = computed(() => can ?? showScope?.can ?? (() => true))

const { showConfig, detailState, canEdit, canDelete, showUrl } = useResourceDetailController({
  resource: () => resource,
  id: () => recordId.value,
  enabled: () => Boolean(open.value && recordId.value),
  can: (action, record) => resolvedCan.value(action, record),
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

const currentIndex = computed(() => {
  if (!recordId.value || !recordIds?.length) return -1
  return recordIds.indexOf(recordId.value)
})

const canNavigateRecords = computed(() => Boolean(recordIds && recordIds.length > 1 && currentIndex.value >= 0))
const hasPrev = computed(() => currentIndex.value > 0)
const hasNext = computed(
  () => currentIndex.value >= 0 && recordIds !== undefined && currentIndex.value < recordIds.length - 1,
)

function goPrev() {
  if (!hasPrev.value || !recordIds) return
  recordId.value = recordIds[currentIndex.value - 1] ?? null
}

function goNext() {
  if (!hasNext.value || !recordIds) return
  recordId.value = recordIds[currentIndex.value + 1] ?? null
}

useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (!open.value || !canNavigateRecords.value) return
  if (event.metaKey || event.ctrlKey || event.altKey) return
  if (hasOpenFloatingOverlay({ allowSingleDialog: true }) || isEditableElement(document.activeElement)) {
    return
  }

  const key = event.key.toLowerCase()
  if (key === 'j') {
    if (!hasNext.value) return
    event.preventDefault()
    goNext()
  } else if (key === 'k') {
    if (!hasPrev.value) return
    event.preventDefault()
    goPrev()
  }
})
</script>

<template>
  <AdaptiveOverlay
    v-model:open="open"
    :title="showConfig.previewTitle?.() ?? resource.meta.title()"
    :description="showConfig.previewDescription?.()"
    :options="previewOverlayOptions"
  >
    <DetailSkeleton
      v-if="detailState.showSkeleton.value || (detailState.query.isFetching.value && !detailState.data.value)"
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

    <template v-if="recordId && (canNavigateRecords || showUrl || canEdit || canDelete)" #footer="{ requestClose }">
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <div v-if="canNavigateRecords" class="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-slot="preview-prev-record"
            :disabled="!hasPrev"
            :aria-label="t('actions.prevRecord')"
            @click="goPrev"
          >
            <ChevronUp data-icon="inline-start" />
            <span>{{ t('actions.prevRecord') }}</span>
            <Kbd class="hidden sm:inline-flex">K</Kbd>
          </Button>
          <span class="px-1 text-xs text-muted-foreground tabular-nums" data-slot="preview-record-position">
            {{ currentIndex + 1 }} / {{ recordIds!.length }}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-slot="preview-next-record"
            :disabled="!hasNext"
            :aria-label="t('actions.nextRecord')"
            @click="goNext"
          >
            <span>{{ t('actions.nextRecord') }}</span>
            <Kbd class="hidden sm:inline-flex">J</Kbd>
            <ChevronDown data-icon="inline-end" />
          </Button>
        </div>

        <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
          <Button
            v-if="canDelete && detailState.data.value"
            type="button"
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
            type="button"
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
      </div>
    </template>
  </AdaptiveOverlay>
</template>
