<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { EditorContent, type Editor } from '@tiptap/vue-3'
import { AlertCircle, Code2, Columns2, Pencil } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from 'cn'
import { createEnumSetter } from '@/lib/reactive'
import TiptapMenus from './TiptapMenus.vue'
import TiptapToolbar from './TiptapToolbar.vue'
import { useTiptapEditor, type EditorOutputFormat } from './useTiptapEditor'

export type MarkdownViewMode = 'wysiwyg' | 'split' | 'source'

const {
  id = undefined,
  outputFormat = 'html',
  placeholder = '',
  minHeightClass = 'min-h-44',
  maxLength = undefined,
  disabled = false,
  invalid = false,
  uploadEndpoint = undefined,
  enableTables = true,
  enableBubbleMenu = true,
  enableFloatingMenu = true,
  showViewModeToggle = false,
  defaultViewMode = 'wysiwyg',
} = defineProps<{
  id?: string
  outputFormat?: EditorOutputFormat
  placeholder?: string
  minHeightClass?: string
  maxLength?: number
  disabled?: boolean
  invalid?: boolean
  uploadEndpoint?: string
  enableTables?: boolean
  enableBubbleMenu?: boolean
  enableFloatingMenu?: boolean
  showViewModeToggle?: boolean
  defaultViewMode?: MarkdownViewMode
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const viewMode = shallowRef<MarkdownViewMode>(defaultViewMode)
const sourceFocused = shallowRef(false)
const imageInputRef = useTemplateRef<HTMLInputElement>('imageInput')

const isSourceOnly = computed(() => outputFormat === 'markdown' && viewMode.value === 'source')

const { editor, isUploadingImage, uploadError, pickAndUploadImage, syncFromModel } = useTiptapEditor({
  id: () => (isSourceOnly.value ? undefined : id),
  modelValue: () => modelValue.value,
  outputFormat: () => outputFormat,
  placeholder: () => placeholder,
  disabled: () => disabled,
  invalid: () => invalid,
  minHeightClass: () => minHeightClass,
  maxLength: () => maxLength,
  uploadEndpoint: () => uploadEndpoint,
  pauseModelSync: () => isSourceOnly.value || sourceFocused.value,
  enableTables,
  onUpdate: (next) => {
    modelValue.value = next
  },
  onBlur: () => emit('blur'),
})

const sourceSyncDebouncer = useDebouncer(
  () => {
    if (!isSourceOnly.value) {
      syncFromModel()
    }
  },
  { wait: 160 },
)
onScopeDispose(() => {
  sourceSyncDebouncer.cancel()
})

const sourceText = computed(() => {
  if (typeof modelValue.value === 'string') return modelValue.value
  if (editor.value && outputFormat === 'markdown') return editor.value.getMarkdown()
  return modelValue.value == null ? '' : String(modelValue.value)
})

const docRevision = shallowRef(0)

function readCharacterCount(instance: Editor): number {
  const storage = instance.storage as {
    characterCount?: { characters: () => number }
  }
  return storage.characterCount?.characters() ?? 0
}

watch(
  editor,
  (instance, _previous, onCleanup) => {
    docRevision.value += 1
    if (!instance) return

    const sync = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (transaction.docChanged) {
        docRevision.value += 1
      }
    }
    instance.on('transaction', sync)
    onCleanup(() => {
      instance.off('transaction', sync)
    })
  },
  { immediate: true },
)

const characterCount = computed(() => {
  void docRevision.value
  if (editor.value) {
    return readCharacterCount(editor.value)
  }
  return typeof modelValue.value === 'string' ? modelValue.value.length : 0
})

const onViewModeChange = createEnumSetter<MarkdownViewMode>(['wysiwyg', 'split', 'source'], (next) => {
  viewMode.value = next
})

function handleSourceInput(val: unknown) {
  if (disabled) return
  modelValue.value = String(val ?? '')
  if (!isSourceOnly.value && sourceFocused.value) {
    sourceSyncDebouncer.maybeExecute()
  }
}

function handleSourceBlur() {
  sourceSyncDebouncer.cancel()
  if (sourceFocused.value) {
    sourceFocused.value = false
    if (!isSourceOnly.value) {
      syncFromModel()
    }
  }
  emit('blur')
}

function openImagePicker() {
  if (disabled || isUploadingImage.value) return
  imageInputRef.value?.click()
}

function handleImageChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) {
    void pickAndUploadImage(file)
  }
  input.value = ''
}
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col overflow-hidden rounded-lg border bg-card',
        invalid && 'border-destructive',
        disabled && 'opacity-75',
      )
    "
  >
    <div v-if="editor" class="border-b bg-muted/30">
      <TiptapToolbar
        :editor="editor"
        :disabled="disabled || isSourceOnly"
        :enable-tables="enableTables"
        :uploading-image="isUploadingImage"
        @pick-image="openImagePicker"
      />
    </div>

    <input
      ref="imageInput"
      type="file"
      tabindex="-1"
      accept="image/png,image/jpeg,image/gif,image/webp"
      class="sr-only"
      @change="handleImageChange"
    />

    <div v-if="uploadError" class="border-b px-3 py-2">
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription>{{ uploadError }}</AlertDescription>
      </Alert>
    </div>

    <div
      :class="
        cn(
          'grid grid-cols-1',
          viewMode === 'split' && outputFormat === 'markdown' && 'sm:grid-cols-2 sm:divide-x',
          minHeightClass,
        )
      "
    >
      <div v-show="!isSourceOnly" class="tiptap-surface flex min-w-0 flex-1 flex-col">
        <TiptapMenus
          v-if="editor"
          :editor="editor"
          :disabled="disabled || isSourceOnly"
          :enable-bubble-menu="enableBubbleMenu"
          :enable-floating-menu="enableFloatingMenu"
          :enable-tables="enableTables"
          :uploading-image="isUploadingImage"
          @pick-image="openImagePicker"
        />
        <EditorContent :editor="editor" class="flex-1" />
      </div>

      <div
        v-show="outputFormat === 'markdown' && viewMode !== 'wysiwyg'"
        class="tiptap-source-surface flex min-w-0 flex-1 flex-col"
      >
        <Textarea
          :id="isSourceOnly ? id : undefined"
          :model-value="sourceText"
          :placeholder="placeholder"
          :disabled="disabled"
          :maxlength="maxLength"
          :aria-invalid="invalid ? true : undefined"
          :class="cn('flex-1 resize-y', minHeightClass)"
          @focus="sourceFocused = true"
          @blur="handleSourceBlur"
          @update:model-value="handleSourceInput"
        />
      </div>
    </div>

    <div
      class="flex items-center justify-between gap-2 border-t bg-muted/20 px-3 py-1 text-[11px] text-muted-foreground tabular-nums"
    >
      <span>
        {{ maxLength ? `${characterCount} / ${maxLength}` : t('form.editorCharacters', { count: characterCount }) }}
      </span>

      <ToggleGroup
        v-if="showViewModeToggle && outputFormat === 'markdown'"
        type="single"
        variant="outline"
        size="sm"
        :model-value="viewMode"
        @update:model-value="onViewModeChange"
      >
        <ToggleGroupItem value="wysiwyg" :aria-label="t('form.editorWysiwyg')">
          <Pencil />
        </ToggleGroupItem>
        <ToggleGroupItem value="split" :aria-label="t('form.editorSplit')" class="hidden sm:inline-flex">
          <Columns2 />
        </ToggleGroupItem>
        <ToggleGroupItem value="source" :aria-label="t('form.editorSource')">
          <Code2 />
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  </div>
</template>

<style scoped>
.tiptap-source-surface :deep([data-slot='textarea']) {
  border: 0;
  border-radius: 0;
  box-shadow: none;
  font-family: var(--font-mono);
  font-size: 0.75rem;
}

.tiptap-source-surface :deep([data-slot='textarea']:focus-visible) {
  box-shadow: none;
}

.tiptap-surface :deep(.tiptap) {
  height: 100%;
  padding: 0.75rem 0.875rem;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--foreground);
  outline: none;
}

.tiptap-surface :deep(.tiptap p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  color: var(--muted-foreground);
  pointer-events: none;
}

.tiptap-surface :deep(.tiptap h1) {
  margin: 0.75rem 0 0.35rem;
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.tiptap-surface :deep(.tiptap h2) {
  margin: 0.65rem 0 0.3rem;
  font-size: 1.0625rem;
  font-weight: 600;
}

.tiptap-surface :deep(.tiptap h3) {
  margin: 0.5rem 0 0.25rem;
  font-size: 0.9375rem;
  font-weight: 600;
}

.tiptap-surface :deep(.tiptap ul) {
  margin: 0.35rem 0;
  list-style-type: disc;
  padding-left: 1.35rem;
}

.tiptap-surface :deep(.tiptap ol) {
  margin: 0.35rem 0;
  list-style-type: decimal;
  padding-left: 1.35rem;
}

.tiptap-surface :deep(.tiptap ul[data-type='taskList']) {
  list-style: none;
  padding-left: 0.25rem;
}

.tiptap-surface :deep(.tiptap ul[data-type='taskList'] li) {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
}

.tiptap-surface :deep(.tiptap ul[data-type='taskList'] li > label) {
  margin-top: 0.15rem;
  user-select: none;
}

.tiptap-surface :deep(.tiptap blockquote) {
  margin: 0.5rem 0;
  border-left: 2px solid var(--border);
  padding-left: 0.75rem;
  color: var(--muted-foreground);
  font-style: italic;
}

.tiptap-surface :deep(.tiptap pre) {
  margin: 0.5rem 0;
  overflow-x: auto;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--muted);
  padding: 0.65rem 0.75rem;
  font-family: var(--font-mono);
  font-size: 0.75rem;
}

.tiptap-surface :deep(.tiptap code) {
  border-radius: var(--radius-sm);
  background: var(--muted);
  padding: 0.1rem 0.3rem;
  font-family: var(--font-mono);
  font-size: 0.85em;
}

.tiptap-surface :deep(.tiptap pre code) {
  background: transparent;
  padding: 0;
}

.tiptap-surface :deep(.tiptap hr) {
  margin: 0.75rem 0;
  border: 0;
  border-top: 1px solid var(--border);
}

.tiptap-surface :deep(.tiptap table) {
  margin: 0.65rem 0;
  width: 100%;
  border-collapse: collapse;
  overflow: hidden;
  table-layout: fixed;
}

.tiptap-surface :deep(.tiptap td),
.tiptap-surface :deep(.tiptap th) {
  position: relative;
  min-width: 4rem;
  border: 1px solid var(--border);
  padding: 0.4rem 0.55rem;
  vertical-align: top;
}

.tiptap-surface :deep(.tiptap th) {
  background: var(--muted);
  font-weight: 600;
  text-align: left;
}

.tiptap-surface :deep(.tiptap .selectedCell::after) {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--accent);
  opacity: 0.45;
  pointer-events: none;
}
</style>
