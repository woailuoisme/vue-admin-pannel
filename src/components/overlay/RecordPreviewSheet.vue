<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronUp, ExternalLink, Pencil, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { DetailSkeleton, ErrorAlert } from '@/components/feedback'
import { AdaptiveOverlay, resolveOverlayOptions, type OverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'

const open = defineModel<boolean>('open', { default: false })

const {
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
  currentIndex = -1,
  totalCount = 0,
  canNavigate = false,
  hasPrev = false,
  hasNext = false,
  showUrl,
  openDetailLabel,
  canEdit = false,
  canDelete = false,
  busy = false,
} = defineProps<{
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
  currentIndex?: number
  totalCount?: number
  canNavigate?: boolean
  hasPrev?: boolean
  hasNext?: boolean
  showUrl?: string
  openDetailLabel?: string
  canEdit?: boolean
  canDelete?: boolean
  busy?: boolean
}>()

const emit = defineEmits<{
  retry: []
  prev: []
  next: []
  edit: []
  delete: []
}>()

const { t } = useI18n()

const hasValidPosition = computed(() => totalCount > 0 && currentIndex >= 0 && currentIndex < totalCount)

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
    v-model:open="open"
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

    <template v-if="canNavigate || showUrl || (hasRecord && (canEdit || canDelete))" #footer="{ requestClose }">
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <div v-if="canNavigate" class="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-slot="preview-prev-record"
            :disabled="!hasPrev"
            :aria-label="t('actions.prevRecord')"
            @click="emit('prev')"
          >
            <ChevronUp data-icon="inline-start" />
            <span>{{ t('actions.prevRecord') }}</span>
            <Kbd class="hidden sm:inline-flex">K</Kbd>
          </Button>
          <span
            v-if="hasValidPosition"
            class="px-1 text-xs text-muted-foreground tabular-nums"
            data-slot="preview-record-position"
          >
            {{ currentIndex + 1 }} / {{ totalCount }}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-slot="preview-next-record"
            :disabled="!hasNext"
            :aria-label="t('actions.nextRecord')"
            @click="emit('next')"
          >
            <span>{{ t('actions.nextRecord') }}</span>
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
            {{ t('actions.delete') }}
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
            {{ t('actions.edit') }}
          </Button>
          <Button v-if="showUrl" variant="outline" as-child @click="requestClose">
            <RouterLink :to="showUrl">
              <ExternalLink data-icon="inline-start" />
              {{ openDetailLabel ?? t('actions.view') }}
            </RouterLink>
          </Button>
        </div>
      </div>
    </template>
  </AdaptiveOverlay>
</template>
