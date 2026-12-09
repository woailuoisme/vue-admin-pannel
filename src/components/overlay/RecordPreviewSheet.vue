<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronUp, ExternalLink, Pencil, Trash2 } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import { AdaptiveOverlay, resolveOverlayOptions, type OverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { m } from '@/paraglide/messages'
import type { RecordPreviewHandle } from './useRecordPreview'

const {
  preview,
  title,
  description,
  overlayOptions,
  showSkeleton = false,
  isError = false,
  loadFailedTitle,
  loadFailedDescription,
  skeletonWithMap = false,
  skeletonRows = 3,
  hasRecord = false,
  showUrl,
  openDetailLabel,
  canEdit = false,
  canDelete = false,
  busy = false,
} = defineProps<{
  preview: RecordPreviewHandle
  title: string
  description?: string
  overlayOptions?: OverlayOptions
  showSkeleton?: boolean
  isError?: boolean
  loadFailedTitle?: string
  loadFailedDescription?: string
  skeletonWithMap?: boolean
  skeletonRows?: number
  hasRecord?: boolean
  showUrl?: string
  openDetailLabel?: string
  canEdit?: boolean
  canDelete?: boolean
  busy?: boolean
}>()

const emit = defineEmits<{
  retry: []
  edit: []
  delete: []
}>()

const hasValidPosition = computed(
  () =>
    preview.totalCount.value > 0 &&
    preview.currentIndex.value >= 0 &&
    preview.currentIndex.value < preview.totalCount.value,
)

const resolvedOverlayOptions = computed(() =>
  resolveOverlayOptions(overlayOptions, undefined, {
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
    v-model:open="preview.open.value"
    :title="title"
    :description="description"
    :options="resolvedOverlayOptions"
    :busy="busy"
  >
    <DetailSkeleton v-if="showSkeleton" :with-map="skeletonWithMap" :rows="skeletonRows" />
    <ErrorAlert
      v-else-if="isError"
      :title="loadFailedTitle"
      :description="loadFailedDescription"
      @retry="emit('retry')"
    />
    <slot v-else-if="hasRecord" />

    <template
      v-if="
        preview.canNavigate.value ||
        showUrl ||
        (hasRecord && (canEdit || canDelete)) ||
        Boolean($slots['footer-actions'])
      "
      #footer="{ requestClose }"
    >
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <div v-if="preview.canNavigate.value" class="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-slot="preview-prev-record"
            :disabled="!preview.hasPrev.value"
            :aria-label="m.actions_prev_record()"
            @click="preview.goPrev()"
          >
            <ChevronUp data-icon="inline-start" />
            <span>{{ m.actions_prev_record() }}</span>
            <Kbd class="hidden sm:inline-flex">K</Kbd>
          </Button>
          <span
            v-if="hasValidPosition"
            class="px-1 text-xs text-muted-foreground tabular-nums"
            data-slot="preview-record-position"
          >
            {{ preview.currentIndex.value + 1 }} / {{ preview.totalCount.value }}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-slot="preview-next-record"
            :disabled="!preview.hasNext.value"
            :aria-label="m.actions_next_record()"
            @click="preview.goNext()"
          >
            <span>{{ m.actions_next_record() }}</span>
            <Kbd class="hidden sm:inline-flex">J</Kbd>
            <ChevronDown data-icon="inline-end" />
          </Button>
        </div>

        <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
          <slot name="footer-actions" :request-close="requestClose" />
          <Button
            v-if="canDelete && hasRecord"
            type="button"
            variant="destructive"
            :disabled="busy"
            @click="emit('delete')"
          >
            <Trash2 data-icon="inline-start" />
            {{ m.actions_delete() }}
          </Button>
          <Button
            v-if="canEdit && hasRecord"
            type="button"
            variant="outline"
            :disabled="busy"
            @click="
              () => {
                requestClose()
                emit('edit')
              }
            "
          >
            <Pencil data-icon="inline-start" />
            {{ m.actions_edit() }}
          </Button>
          <Button v-if="showUrl" variant="outline" as-child @click="requestClose">
            <RouterLink :to="showUrl">
              <ExternalLink data-icon="inline-start" />
              {{ openDetailLabel ?? m.actions_view() }}
            </RouterLink>
          </Button>
        </div>
      </div>
    </template>
  </AdaptiveOverlay>
</template>
