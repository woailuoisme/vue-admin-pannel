<script setup lang="ts">
import { computed } from 'vue'
import { Plus } from '@lucide/vue'
import { compact } from 'es-toolkit/array'
import {
  TagsInput,
  TagsInputInput,
  TagsInputItem,
  TagsInputItemDelete,
  TagsInputItemText,
} from '@/components/ui/tags-input'
import { resolveLabel } from '../factories'
import type { TagsFieldConfig } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  config: TagsFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string[]]
  blur: []
}>()

const tagList = computed(() =>
  Array.isArray(props.modelValue) ? props.modelValue.map(String) : [],
)

const availableSuggestions = computed(() => {
  const suggestions = props.config.suggestions ?? []
  if (!suggestions.length) return []
  const existing = new Set(tagList.value)
  return suggestions.filter((s) => !existing.has(s))
})

const isMaxReached = computed(
  () => typeof props.config.max === 'number' && tagList.value.length >= props.config.max,
)

function onUpdate(val: unknown[]) {
  const clean = compact(val.map((item) => String(item).trim()))
  const limited = typeof props.config.max === 'number' ? clean.slice(0, props.config.max) : clean
  emit('update:modelValue', limited)
  emit('blur')
}

function addSuggestion(tag: string) {
  if (props.disabled || isMaxReached.value) return
  if (tagList.value.includes(tag)) return
  onUpdate([...tagList.value, tag])
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <TagsInput
      :id="id"
      :model-value="tagList"
      :disabled="disabled"
      :max="config.max"
      :aria-invalid="invalid ? true : undefined"
      @update:model-value="onUpdate"
    >
      <TagsInputItem v-for="item in tagList" :key="item" :value="item">
        <TagsInputItemText />
        <TagsInputItemDelete />
      </TagsInputItem>
      <TagsInputInput :placeholder="resolveLabel(config.placeholder)" @blur="emit('blur')" />
    </TagsInput>

    <div
      v-if="availableSuggestions.length > 0 && !isMaxReached"
      class="flex flex-wrap items-center gap-1.5"
    >
      <button
        v-for="tag in availableSuggestions"
        :key="tag"
        type="button"
        :disabled="disabled"
        class="inline-flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground disabled:opacity-50"
        @click="addSuggestion(tag)"
      >
        <Plus class="size-3" />
        <span>{{ tag }}</span>
      </button>
    </div>
  </div>
</template>
