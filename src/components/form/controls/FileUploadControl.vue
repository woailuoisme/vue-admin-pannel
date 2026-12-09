<script setup lang="ts">
import { computed, onScopeDispose, useId, watch } from 'vue'
import { FileText, RotateCw, Upload, X } from '@lucide/vue'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useFileUploadField } from '../composables/useFileUploadField'
import SortableItemActions from '../sortable/SortableItemActions.vue'
import SortableItemRow from '../sortable/SortableItemRow.vue'
import SortableListContainer from '../sortable/SortableListContainer.vue'
import type { FileUploadControlConfig, SharedFileUploadOptions, UploadedFileItem } from '../types'
import { tryUseAppFormContext } from '../useAppForm'
import FileDropzone from './FileDropzone.vue'
import { m } from '@/paraglide/messages'

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const {
  id = undefined,
  accept = undefined,
  multiple = false,
  maxFiles = undefined,
  maxSizeKb = undefined,
  endpoint = '/uploads',
  fieldName = undefined,
  headers = undefined,
  withCredentials = undefined,
  autoProceed = true,
  maxConcurrent = undefined,
  meta = undefined,
  imagePreview = true,
  reorderable = false,
  valueMode = 'object',
  onUpload = undefined,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  accept?: string
  multiple?: boolean
  maxFiles?: number
  maxSizeKb?: number
  endpoint?: string
  fieldName?: string
  headers?: SharedFileUploadOptions['headers']
  withCredentials?: boolean
  autoProceed?: boolean
  maxConcurrent?: number
  meta?: Record<string, unknown>
  imagePreview?: boolean
  reorderable?: boolean
  valueMode?: 'object' | 'url'
  onUpload?: (file: File) => Promise<UploadedFileItem | string>
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const fallbackId = useId()
const resolvedId = computed(() => id ?? fallbackId)
const formCtx = tryUseAppFormContext()

const uploadConfig = computed<FileUploadControlConfig>(() => ({
  accept,
  multiple,
  maxFiles,
  maxSizeKb,
  endpoint,
  fieldName,
  headers,
  withCredentials,
  autoProceed,
  maxConcurrent,
  meta,
  imagePreview,
  reorderable,
  valueMode,
  onUpload,
}))

const {
  localError,
  queueFiles,
  persistedFileViews,
  isMultiple,
  canDragSort,
  hasIdleFiles,
  isUploading,
  addIncomingFiles,
  startUpload,
  retryUpload,
  cancelUpload,
  removeFile,
  moveFile,
  reorderFiles,
} = useFileUploadField({
  id: resolvedId,
  disabled: () => disabled,
  modelValue: () => modelValue.value,
  config: uploadConfig,
  onCommit: (next) => {
    modelValue.value = next
    emit('blur')
  },
})

let trackedUploadActive = false
watch(
  isUploading,
  (uploading) => {
    if (!formCtx) return
    if (uploading && !trackedUploadActive) {
      trackedUploadActive = true
      formCtx.registerUploadStart()
    } else if (!uploading && trackedUploadActive) {
      trackedUploadActive = false
      formCtx.registerUploadEnd()
    }
  },
  { immediate: true },
)

onScopeDispose(() => {
  if (trackedUploadActive) {
    trackedUploadActive = false
    formCtx?.registerUploadEnd()
  }
})
</script>

<template>
  <div class="flex flex-col gap-3">
    <FileDropzone
      :id="resolvedId"
      :accept="accept"
      :multiple="isMultiple"
      :max-size-kb="maxSizeKb"
      :uploading="isUploading"
      :disabled="disabled"
      :invalid="invalid || Boolean(localError)"
      @select-files="addIncomingFiles"
    />

    <Alert v-if="localError" variant="destructive">
      <AlertDescription>{{ localError }}</AlertDescription>
    </Alert>

    <div v-if="queueFiles.length > 0" class="flex flex-col gap-2">
      <div
        v-for="qf in queueFiles"
        :key="qf.id"
        data-slot="upload-queue-item"
        class="flex items-center gap-3 rounded-lg border bg-card p-2.5"
      >
        <img
          v-if="qf.showPreview"
          :src="qf.previewUrl"
          :alt="qf.name"
          class="size-10 shrink-0 rounded border object-cover"
        />
        <div v-else class="flex size-10 shrink-0 items-center justify-center rounded border bg-muted">
          <FileText class="size-5 text-muted-foreground" />
        </div>

        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="truncate font-medium">{{ qf.name }}</span>
            <span class="shrink-0 text-muted-foreground tabular-nums">{{ formatBytes(qf.size) }}</span>
          </div>
          <Progress :model-value="qf.percentage" class="h-1.5" />
          <span v-if="qf.errorMessage" class="text-xs text-destructive">{{ qf.errorMessage }}</span>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <Button
            v-if="qf.status === 'error'"
            type="button"
            variant="ghost"
            size="icon-xs"
            :aria-label="m.form_upload_retry()"
            @click="retryUpload(qf.id)"
          >
            <RotateCw />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :aria-label="m.actions_cancel()"
            @click="cancelUpload(qf.id)"
          >
            <X />
          </Button>
        </div>
      </div>

      <div v-if="hasIdleFiles && !autoProceed" class="flex justify-end">
        <Button type="button" size="sm" :disabled="disabled || isUploading" @click="startUpload">
          <Upload data-icon="inline-start" />
          {{ m.form_upload_start() }}
        </Button>
      </div>
    </div>

    <SortableListContainer
      v-if="persistedFileViews.length > 0"
      :reorderable="canDragSort"
      :disabled="disabled"
      class="gap-2"
      @reorder="reorderFiles"
    >
      <SortableItemRow
        v-for="(item, idx) in persistedFileViews"
        :key="item.id || item.url || idx"
        :item-id="item.id || `file-${idx}`"
        :index="idx"
        :can-drag="canDragSort"
        :drag-disabled="disabled"
        variant="attachment-row"
        data-slot="uploaded-file-item"
      >
        <div class="flex items-center gap-3">
          <img
            v-if="item.showPreview"
            :src="item.url"
            :alt="item.name"
            class="size-10 shrink-0 rounded border object-cover"
          />
          <div v-else class="flex size-10 shrink-0 items-center justify-center rounded border bg-muted">
            <FileText class="size-5 text-muted-foreground" />
          </div>

          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <span class="truncate text-sm font-medium">{{ item.name }}</span>
            <span v-if="item.size" class="text-xs text-muted-foreground tabular-nums">
              {{ formatBytes(item.size) }}
            </span>
          </div>
        </div>

        <template #actions>
          <SortableItemActions
            :index="idx"
            :total="persistedFileViews.length"
            :reorderable="canDragSort"
            can-delete
            :disabled="disabled"
            @move-up="moveFile(idx, -1)"
            @move-down="moveFile(idx, 1)"
            @remove="removeFile(idx)"
          />
        </template>
      </SortableItemRow>
    </SortableListContainer>
  </div>
</template>
