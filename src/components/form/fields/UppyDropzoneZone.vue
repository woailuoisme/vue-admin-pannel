<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useDropzone } from '@uppy/vue'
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
  'before-select': []
}>()

const { t } = useI18n()
const isDragging = shallowRef(false)

const { getRootProps, getInputProps } = useDropzone({
  onDragEnter: () => {
    if (!disabled) isDragging.value = true
  },
  onDragOver: () => {
    if (!disabled) isDragging.value = true
  },
  onDragLeave: () => {
    isDragging.value = false
  },
  onDrop: () => {
    isDragging.value = false
    if (!disabled) emit('before-select')
  },
  onFileInputChange: () => {
    if (!disabled) emit('before-select')
  },
})

const rootProps = computed(() => {
  const raw = getRootProps()
  return {
    ondragenter: raw.ondragenter,
    ondragover: raw.ondragover,
    ondragleave: raw.ondragleave,
    ondrop: raw.ondrop,
    onclick: disabled ? undefined : raw.onclick,
  }
})

const inputProps = computed(() => getInputProps())

function openFileDialog() {
  if (disabled) return
  rootProps.value.onclick?.()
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
    v-bind="rootProps"
    @keydown.enter.prevent="openFileDialog"
    @keydown.space.prevent="openFileDialog"
  >
    <input
      v-bind="inputProps"
      tabindex="-1"
      class="sr-only"
      :accept="accept"
      :multiple="multiple"
      :disabled="disabled"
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
