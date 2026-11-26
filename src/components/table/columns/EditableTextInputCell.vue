<script setup lang="ts">
import { nextTick, ref, shallowRef, watch } from 'vue'
import { Pencil } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'

const props = withDefaults(
  defineProps<{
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
  }>(),
  {
    displayText: undefined,
    editMode: 'click',
    type: 'text',
    disabled: false,
    min: undefined,
    max: undefined,
    step: undefined,
    placeholder: undefined,
    ariaLabel: undefined,
    validate: undefined,
  },
)

const { t } = useI18n()

const editing = shallowRef(props.editMode === 'always')
const draft = shallowRef<string | number>(String(props.value ?? ''))
const errorMessage = shallowRef<string | null>(null)
const pending = shallowRef(false)
const inputWrapperRef = ref<HTMLElement | null>(null)

watch(
  () => props.value,
  (next) => {
    if (!pending.value) {
      draft.value = String(next ?? '')
      errorMessage.value = null
    }
  },
)

watch(
  () => props.editMode,
  (nextMode) => {
    editing.value = nextMode === 'always'
  },
)

async function startEditing() {
  if (props.disabled || pending.value) return
  draft.value = String(props.value ?? '')
  errorMessage.value = null
  editing.value = true
  await nextTick()
  const el = inputWrapperRef.value?.querySelector('input')
  el?.focus()
  el?.select()
}

async function commit() {
  const raw = String(draft.value ?? '').trim()
  const original = String(props.value ?? '').trim()
  if (raw === original) {
    errorMessage.value = null
    if (props.editMode === 'click') {
      editing.value = false
    }
    return
  }

  if (props.validate) {
    const err = props.validate(raw)
    if (err) {
      errorMessage.value = err
      return
    }
  }

  errorMessage.value = null
  pending.value = true
  try {
    await props.onCommit(raw)
    if (props.editMode === 'click') {
      editing.value = false
    }
  } catch {
    draft.value = String(props.value ?? '')
  } finally {
    pending.value = false
  }
}

function revert() {
  draft.value = String(props.value ?? '')
  errorMessage.value = null
  if (props.editMode === 'click') {
    editing.value = false
  }
}
</script>

<template>
  <div class="inline-flex flex-col gap-1" @click.stop>
    <button
      v-if="editMode === 'click' && !editing"
      type="button"
      :disabled="disabled"
      :aria-label="
        ariaLabel
          ? `${ariaLabel} (${t('table.editable.clickToEdit')})`
          : t('table.editable.clickToEdit')
      "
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

    <template v-else>
      <div ref="inputWrapperRef" class="relative flex items-center">
        <Input
          v-model="draft"
          :type="type"
          :min="min"
          :max="max"
          :step="step"
          :placeholder="placeholder"
          :disabled="disabled || pending"
          :aria-label="ariaLabel"
          :aria-invalid="errorMessage ? true : undefined"
          class="h-8 w-24 min-w-0 px-2 text-xs tabular-nums"
          @blur="commit"
          @keydown.enter.prevent="commit"
          @keydown.escape.prevent="revert"
        />
        <Spinner v-if="pending" class="ml-1.5 size-3.5 shrink-0 text-muted-foreground" />
      </div>
      <span v-if="errorMessage" class="text-[11px] leading-tight text-destructive">
        {{ errorMessage }}
      </span>
    </template>
  </div>
</template>
