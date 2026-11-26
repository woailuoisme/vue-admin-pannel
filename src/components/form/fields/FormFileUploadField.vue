<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { ArrowDown, ArrowUp, FileText, Trash2, UploadCloud } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import type { FileUploadFieldConfig, UploadedFileItem } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  config: FileUploadFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: UploadedFileItem | UploadedFileItem[] | string | string[] | null]
  blur: []
}>()

const { t } = useI18n()
const inputEl = useTemplateRef<HTMLInputElement>('fileInputRef')
const isDragging = shallowRef(false)
const isUploading = shallowRef(false)
const localError = shallowRef<string | null>(null)

function sanitizeFileUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:image/') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    return trimmed
  }
  return ''
}

function normalizeItem(raw: unknown, idx: number): UploadedFileItem | null {
  if (!raw) return null
  if (typeof raw === 'string') {
    const safeUrl = sanitizeFileUrl(raw)
    if (!safeUrl) return null
    return {
      id: `url-${idx}`,
      name: safeUrl.split('/').pop() || safeUrl,
      size: 0,
      type: /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(safeUrl)
        ? 'image/unknown'
        : 'application/octet-stream',
      url: safeUrl,
    }
  }
  if (typeof raw === 'object') {
    const obj = raw as Partial<UploadedFileItem>
    return {
      id: String(obj.id ?? `file-${idx}`),
      name: String(obj.name ?? 'file'),
      size: Number(obj.size ?? 0),
      type: String(obj.type ?? ''),
      url: sanitizeFileUrl(String(obj.url ?? '')),
    }
  }
  return null
}

const fileList = computed<UploadedFileItem[]>(() => {
  if (Array.isArray(props.modelValue)) {
    return props.modelValue
      .map(normalizeItem)
      .filter((item): item is UploadedFileItem => item !== null)
  }
  const single = normalizeItem(props.modelValue, 0)
  return single ? [single] : []
})

function formatFileSize(bytes: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isImage(file: UploadedFileItem): boolean {
  return file.type.startsWith('image/') || file.url.startsWith('data:image/')
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result ?? '')), { once: true })
    reader.addEventListener('error', () => reject(new Error('File read error')), { once: true })
    reader.readAsDataURL(file)
  })
}

async function processFiles(rawFiles: FileList | File[]) {
  if (props.disabled) return
  localError.value = null
  const incoming = [...rawFiles]
  if (incoming.length === 0) return

  const maxFiles = props.config.multiple ? props.config.maxFiles : 1
  if (
    maxFiles &&
    (props.config.multiple ? fileList.value.length + incoming.length : incoming.length) > maxFiles
  ) {
    localError.value = t('form.maxFilesExceeded', { count: maxFiles })
    return
  }

  for (const file of incoming) {
    if (props.config.maxSizeKb && file.size > props.config.maxSizeKb * 1024) {
      localError.value = t('form.fileTooLarge', { size: props.config.maxSizeKb })
      return
    }
  }

  isUploading.value = true
  try {
    const uploaded: UploadedFileItem[] = await Promise.all(
      incoming.map(async (file) => {
        if (props.config.onUpload) {
          const result = await props.config.onUpload(file)
          return typeof result === 'string'
            ? {
                id: `${Date.now()}-${file.name}`,
                name: file.name,
                size: file.size,
                type: file.type,
                url: result,
              }
            : result
        }
        const dataUrl = await readAsDataUrl(file)
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          type: file.type,
          url: dataUrl,
        }
      }),
    )

    if (props.config.multiple) {
      emit('update:modelValue', [...fileList.value, ...uploaded])
    } else {
      emit('update:modelValue', uploaded[0] ?? null)
    }
    emit('blur')
  } finally {
    isUploading.value = false
    if (inputEl.value) {
      inputEl.value.value = ''
    }
  }
}

function removeFile(idx: number) {
  if (props.disabled) return
  if (!props.config.multiple) {
    emit('update:modelValue', null)
  } else {
    emit(
      'update:modelValue',
      fileList.value.filter((_, i) => i !== idx),
    )
  }
  emit('blur')
}

function moveFile(idx: number, delta: -1 | 1) {
  if (props.disabled || !props.config.multiple) return
  const target = idx + delta
  if (target < 0 || target >= fileList.value.length) return
  const next = [...fileList.value]
  const cur = next[idx]!
  next[idx] = next[target]!
  next[target] = cur
  emit('update:modelValue', next)
  emit('blur')
}

function onDrop(event: DragEvent) {
  isDragging.value = false
  if (event.dataTransfer?.files) {
    void processFiles(event.dataTransfer.files)
  }
}
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div
      role="button"
      tabindex="0"
      :aria-invalid="invalid ? true : undefined"
      :class="
        cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-center transition-colors',
          isDragging ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/30',
          invalid && 'border-destructive',
          disabled && 'pointer-events-none opacity-60',
        )
      "
      @click="inputEl?.click()"
      @keydown.enter.prevent="inputEl?.click()"
      @keydown.space.prevent="inputEl?.click()"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="onDrop"
    >
      <input
        :id="id"
        ref="fileInputRef"
        type="file"
        class="sr-only"
        :accept="config.accept"
        :multiple="Boolean(config.multiple)"
        :disabled="disabled"
        @change="
          (e) =>
            (e.target as HTMLInputElement).files &&
            processFiles((e.target as HTMLInputElement).files!)
        "
      />
      <Spinner v-if="isUploading" class="size-6 text-muted-foreground" />
      <UploadCloud v-else class="size-6 text-muted-foreground" />
      <div class="flex flex-col gap-0.5 text-xs">
        <span class="font-medium">{{ t('form.uploadDropHint') }}</span>
        <span v-if="config.accept || config.maxSizeKb" class="text-muted-foreground">
          {{
            [config.accept, config.maxSizeKb ? `≤ ${config.maxSizeKb} KB` : '']
              .filter(Boolean)
              .join(' · ')
          }}
        </span>
      </div>
    </div>

    <span v-if="localError" class="text-xs text-destructive">{{ localError }}</span>

    <ul v-if="fileList.length > 0" class="flex flex-col gap-2">
      <li
        v-for="(file, idx) in fileList"
        :key="file.id"
        class="flex items-center justify-between gap-3 rounded-lg border bg-card p-2"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <img
            v-if="config.imagePreview !== false && isImage(file) && file.url"
            :src="file.url"
            :alt="file.name"
            class="size-10 shrink-0 rounded border object-cover"
          />
          <div
            v-else
            class="flex size-10 shrink-0 items-center justify-center rounded border bg-muted text-muted-foreground"
          >
            <FileText class="size-5" />
          </div>
          <div class="flex min-w-0 flex-col">
            <span class="truncate text-xs font-medium">{{ file.name }}</span>
            <span v-if="file.size" class="text-[11px] text-muted-foreground tabular-nums">
              {{ formatFileSize(file.size) }}
            </span>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <template v-if="config.reorderable && config.multiple">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :disabled="disabled || idx === 0"
              :aria-label="t('table.moveUp')"
              @click="moveFile(idx, -1)"
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :disabled="disabled || idx === fileList.length - 1"
              :aria-label="t('table.moveDown')"
              @click="moveFile(idx, 1)"
            >
              <ArrowDown />
            </Button>
          </template>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :disabled="disabled"
            :aria-label="t('actions.delete')"
            @click="removeFile(idx)"
          >
            <Trash2 />
          </Button>
        </div>
      </li>
    </ul>
  </div>
</template>
