<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue'
import { UploadCloud } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { compact } from 'es-toolkit/array'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'

const {
  id,
  accept = undefined,
  multiple = false,
  maxSizeKb = undefined,
  uploading = false,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  accept?: string
  multiple?: boolean
  maxSizeKb?: number
  uploading?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'select-files': [files: File[]]
}>()

const { t } = useI18n()
const isDragging = shallowRef(false)
const fileInputRef = useTemplateRef<HTMLInputElement>('fileInput')

function openFileDialog() {
  if (disabled) return
  fileInputRef.value?.click()
}

function handleDragEnter() {
  if (!disabled) isDragging.value = true
}

function handleDragOver() {
  if (!disabled) isDragging.value = true
}

function handleDragLeave(event: DragEvent) {
  const currentTarget = event.currentTarget as HTMLElement | null
  if (currentTarget && event.relatedTarget instanceof Node && currentTarget.contains(event.relatedTarget)) {
    return
  }
  isDragging.value = false
}

function handleDrop(event: DragEvent) {
  isDragging.value = false
  if (disabled) return
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (files.length > 0) {
    emit('select-files', files)
  }
}

function handleFileInputChange(event: Event) {
  const target = event.target as HTMLInputElement | null
  const files = Array.from(target?.files ?? [])
  if (!disabled && files.length > 0) {
    emit('select-files', files)
  }
  if (target?.value) {
    target.value = ''
  }
}
</script>

<template>
  <div
    :id="id"
    role="button"
    :tabindex="disabled ? -1 : 0"
    :aria-disabled="disabled ? true : undefined"
    :aria-invalid="invalid ? true : undefined"
    :class="
      cn(
        'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-center transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
        isDragging ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/30',
        invalid && 'border-destructive',
        disabled && 'pointer-events-none opacity-60',
      )
    "
    @click="openFileDialog"
    @dragenter.prevent.stop="handleDragEnter"
    @dragover.prevent.stop="handleDragOver"
    @dragleave.prevent.stop="handleDragLeave"
    @drop.prevent.stop="handleDrop"
    @keydown.enter.prevent="openFileDialog"
    @keydown.space.prevent="openFileDialog"
  >
    <input
      ref="fileInput"
      type="file"
      tabindex="-1"
      class="sr-only"
      :accept="accept"
      :multiple="multiple"
      :disabled="disabled"
      @click.stop
      @change="handleFileInputChange"
    />
    <Spinner v-if="uploading" class="size-6 text-muted-foreground" />
    <UploadCloud v-else class="size-6 text-muted-foreground" />
    <div class="flex flex-col gap-0.5 text-xs">
      <span class="font-medium">{{ t('form.uploadDropHint') }}</span>
      <span v-if="accept || maxSizeKb" class="text-muted-foreground">
        {{ compact([accept, maxSizeKb ? `<= ${maxSizeKb} KB` : '']).join(' · ') }}
      </span>
    </div>
  </div>
</template>
