<script setup lang="ts">
import { onScopeDispose, watch } from 'vue'
import { useAutoAnimate } from '@formkit/auto-animate/vue'
import { UppyContextProvider } from '@uppy/vue'
import { AlertCircle, FileText, RotateCw, Upload, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import type { FileUploadFieldConfig } from '../types'
import { tryUseFormSchemaContext } from '../useFormSchema'
import SortableItemActions from './SortableItemActions.vue'
import SortableItemRow from './SortableItemRow.vue'
import SortableListContainer from './SortableListContainer.vue'
import UppyDropzoneZone from './UppyDropzoneZone.vue'
import { useUppyFileField } from './useUppyFileField'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: FileUploadFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const formCtx = tryUseFormSchemaContext()
const [feedbackRef] = useAutoAnimate<HTMLDivElement>({ duration: 160 })
const [queueListRef] = useAutoAnimate<HTMLDivElement>({ duration: 180 })

const {
  uppy,
  localError,
  queueFiles,
  persistedFileViews,
  isMultiple,
  canDragSort,
  hasIdleFiles,
  isUploading,
  prepareForIncomingFiles,
  startUpload,
  retryUpload,
  cancelUpload,
  removeFile,
  moveFile,
  reorderFiles,
} = useUppyFileField({
  id: () => id,
  modelValue: () => modelValue.value,
  config: () => config,
  disabled: () => disabled,
  onCommit: (nextValue) => {
    modelValue.value = nextValue
    emit('blur')
  },
})

watch(
  isUploading,
  (uploading) => {
    formCtx?.setFieldUploading(config.name, uploading)
  },
  { immediate: true },
)

onScopeDispose(() => {
  formCtx?.setFieldUploading(config.name, false)
})

function formatFileSize(bytes: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
</script>

<template>
  <UppyContextProvider :uppy="uppy">
    <div class="flex flex-col gap-2.5">
      <UppyDropzoneZone
        :id="id"
        :accept="config.accept"
        :multiple="isMultiple"
        :max-size-kb="config.maxSizeKb"
        :uploading="isUploading"
        :disabled="disabled"
        :invalid="invalid"
        @before-select="prepareForIncomingFiles"
      />

      <div ref="feedbackRef" class="flex flex-col gap-2">
        <Alert v-if="localError" variant="destructive">
          <AlertCircle />
          <AlertDescription>{{ localError }}</AlertDescription>
        </Alert>

        <div v-if="config.autoProceed === false && hasIdleFiles" class="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            :disabled="disabled || isUploading"
            @click="startUpload"
          >
            <Upload data-icon="inline-start" />
            <span>{{ t('form.uploadStart') }}</span>
          </Button>
        </div>
      </div>

      <div v-if="queueFiles.length > 0" ref="queueListRef" class="flex flex-col gap-2">
        <Attachment
          v-for="queued in queueFiles"
          :key="queued.id"
          :state="queued.status"
          size="sm"
          class="w-full"
        >
          <AttachmentMedia :variant="queued.showPreview ? 'image' : 'icon'">
            <img v-if="queued.showPreview" :src="queued.previewUrl" :alt="queued.name" />
            <FileText v-else />
          </AttachmentMedia>
          <AttachmentContent class="min-w-0 flex-1">
            <AttachmentTitle>{{ queued.name }}</AttachmentTitle>
            <AttachmentDescription>
              <span v-if="queued.status === 'error'" class="text-destructive">
                {{ queued.errorMessage || t('form.uploadFailed') }}
              </span>
              <span v-else-if="queued.status === 'uploading'" class="tabular-nums">
                {{ formatFileSize(queued.size) }} · {{ queued.percentage }}%
              </span>
              <span v-else-if="queued.size" class="tabular-nums">
                {{ formatFileSize(queued.size) }}
              </span>
            </AttachmentDescription>
            <Progress
              v-if="queued.status === 'uploading'"
              :model-value="queued.percentage"
              class="mt-1"
            />
          </AttachmentContent>

          <AttachmentActions class="ml-auto">
            <AttachmentAction
              v-if="queued.status === 'error'"
              type="button"
              :disabled="disabled"
              :aria-label="t('form.uploadRetry')"
              @click="retryUpload(queued.id)"
            >
              <RotateCw />
            </AttachmentAction>
            <AttachmentAction
              type="button"
              :disabled="disabled"
              :aria-label="t('actions.cancel')"
              @click="cancelUpload(queued.id)"
            >
              <X />
            </AttachmentAction>
          </AttachmentActions>
        </Attachment>
      </div>

      <SortableListContainer
        v-if="persistedFileViews.length > 0"
        :reorderable="canDragSort"
        :disabled="disabled"
        class="gap-2"
        @reorder="reorderFiles"
      >
        <SortableItemRow
          v-for="(file, idx) in persistedFileViews"
          :key="file.id"
          :item-id="file.id"
          :index="idx"
          :can-drag="canDragSort"
          :drag-disabled="disabled"
          variant="attachment-row"
        >
          <Attachment state="done" size="sm" class="w-full">
            <AttachmentMedia :variant="file.showPreview ? 'image' : 'icon'">
              <img v-if="file.showPreview" :src="file.url" :alt="file.name" />
              <FileText v-else />
            </AttachmentMedia>
            <AttachmentContent class="min-w-0 flex-1">
              <AttachmentTitle>{{ file.name }}</AttachmentTitle>
              <AttachmentDescription v-if="file.size" class="tabular-nums">
                {{ formatFileSize(file.size) }}
              </AttachmentDescription>
            </AttachmentContent>

            <AttachmentActions class="ml-auto">
              <SortableItemActions
                :index="idx"
                :total="persistedFileViews.length"
                :reorderable="canDragSort"
                :disabled="disabled"
                @move-up="moveFile(idx, -1)"
                @move-down="moveFile(idx, 1)"
                @remove="removeFile(idx)"
              />
            </AttachmentActions>
          </Attachment>
        </SortableItemRow>
      </SortableListContainer>
    </div>
  </UppyContextProvider>
</template>
