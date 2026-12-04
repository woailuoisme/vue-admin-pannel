<script setup lang="ts">
import { nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { Pencil } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/components/ui/input'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'

const {
  value,
  displayText = undefined,
  editMode = 'click',
  type = 'text',
  disabled = false,
  min = undefined,
  max = undefined,
  step = undefined,
  placeholder = undefined,
  ariaLabel = undefined,
  validate = undefined,
  onCommit,
} = defineProps<{
  value: string | number
  displayText?: string
  editMode?: 'click' | 'always'
  type?: 'text' | 'number'
  disabled?: boolean
  min?: number
  max?: number
  step?: number | string
  placeholder?: string
  ariaLabel?: string
  validate?: (nextValue: string) => string | null | undefined
  onCommit: (nextValue: string) => Promise<void> | void
}>()

const { t } = useI18n()

const editing = shallowRef(editMode === 'always')
const draft = shallowRef<string | number>(String(value ?? ''))
const errorMessage = shallowRef<string | null>(null)
const pending = shallowRef(false)
const inputWrapperRef = useTemplateRef<HTMLElement>('inputWrapperRef')

watch(
  () => value,
  (next) => {
    if (!pending.value) {
      draft.value = String(next ?? '')
      errorMessage.value = null
    }
  },
)

watch(
  () => editMode,
  (nextMode) => {
    editing.value = nextMode === 'always'
  },
)

function handleDraftUpdate(next: string | number) {
  draft.value = next
  if (errorMessage.value) {
    errorMessage.value = null
  }
}

async function startEditing() {
  if (disabled || pending.value) return
  draft.value = String(value ?? '')
  errorMessage.value = null
  editing.value = true
  await nextTick()
  const el = inputWrapperRef.value?.querySelector('input')
  el?.focus()
  el?.select()
}

async function commit() {
  if (disabled || pending.value) return
  const raw = String(draft.value ?? '').trim()
  const original = String(value ?? '').trim()
  if (raw === original) {
    errorMessage.value = null
    if (editMode === 'click') {
      editing.value = false
    }
    return
  }

  if (validate) {
    const err = validate(raw)
    if (err) {
      errorMessage.value = err
      return
    }
  }

  errorMessage.value = null
  pending.value = true
  try {
    await onCommit(raw)
    if (editMode === 'click') {
      editing.value = false
    }
  } catch {
    draft.value = String(value ?? '')
  } finally {
    pending.value = false
  }
}

function revert() {
  if (pending.value) return
  draft.value = String(value ?? '')
  errorMessage.value = null
  if (editMode === 'click') {
    editing.value = false
  }
}
</script>

<template>
  <div class="inline-flex items-center" @click.stop>
    <button
      v-if="editMode === 'click' && !editing"
      type="button"
      :disabled="disabled"
      :aria-label="ariaLabel ? `${ariaLabel} (${t('table.editable.clickToEdit')})` : t('table.editable.clickToEdit')"
      :class="
        cn(
          'group/edit inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-left text-sm tabular-nums transition-colors',
          !disabled &&
            'cursor-pointer border border-transparent hover:border-dashed hover:border-border hover:bg-muted/60',
          disabled && 'cursor-default opacity-60',
        )
      "
      @click="startEditing"
    >
      <span>{{ displayText ?? (value === '' ? '—' : value) }}</span>
      <Pencil
        v-if="!disabled"
        class="size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/edit:opacity-100"
      />
    </button>

    <Popover v-else :open="Boolean(errorMessage)" @update:open="(open) => !open && (errorMessage = null)">
      <PopoverAnchor as-child>
        <div ref="inputWrapperRef" class="relative flex items-center gap-1.5">
          <Input
            :model-value="draft"
            :type="type"
            :min="min"
            :max="max"
            :step="step"
            :placeholder="placeholder"
            :disabled="disabled || pending"
            :aria-label="ariaLabel"
            :aria-invalid="errorMessage ? true : undefined"
            class="h-8 w-24 min-w-0 px-2 text-xs tabular-nums"
            @update:model-value="handleDraftUpdate"
            @blur="commit"
            @keydown.enter.prevent="commit"
            @keydown.escape.prevent="revert"
          />
          <Spinner v-if="pending" class="size-3.5 shrink-0 text-muted-foreground" />
        </div>
      </PopoverAnchor>
      <PopoverContent
        side="bottom"
        align="start"
        class="w-auto max-w-64 px-2.5 py-1.5 text-xs text-destructive"
        @open-auto-focus.prevent
      >
        <span role="alert">{{ errorMessage }}</span>
      </PopoverContent>
    </Popover>
  </div>
</template>
