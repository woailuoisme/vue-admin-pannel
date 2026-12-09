<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Plus } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import {
  TagsInput,
  TagsInputInput,
  TagsInputItem,
  TagsInputItemDelete,
  TagsInputItemText,
} from '@/components/ui/tags-input'

const {
  id = undefined,
  placeholder = undefined,
  suggestions = undefined,
  maxTags = undefined,
  splitKeys = [',', 'Enter'],
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  placeholder?: string
  suggestions?: readonly string[]
  maxTags?: number
  splitKeys?: readonly string[]
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const inputText = shallowRef('')

const tags = computed<string[]>(() => (Array.isArray(modelValue.value) ? modelValue.value.map(String) : []))

const remainingSuggestions = computed(() => {
  if (!suggestions?.length) return []
  const existing = new Set(tags.value)
  return suggestions.filter((s) => !existing.has(s))
})

const canAddMore = computed(() => maxTags === undefined || tags.value.length < maxTags)

function commitTags(next: string[]) {
  const unique = Array.from(new Set(next.map((t) => t.trim()).filter(Boolean)))
  modelValue.value = maxTags !== undefined ? unique.slice(0, maxTags) : unique
  emit('blur')
}

function addSuggestion(tag: string) {
  if (disabled || !canAddMore.value) return
  commitTags([...tags.value, tag])
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' && splitKeys.includes(event.key) && inputText.value.trim()) {
    event.preventDefault()
    if (canAddMore.value) {
      commitTags([...tags.value, inputText.value])
    }
    inputText.value = ''
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <TagsInput
      :model-value="tags"
      :max="maxTags"
      :disabled="disabled || !canAddMore"
      :aria-invalid="invalid ? true : undefined"
      class="w-full"
      @update:model-value="(val) => commitTags(Array.isArray(val) ? val.map(String) : [])"
    >
      <TagsInputItem v-for="tag in tags" :key="tag" :value="tag">
        <TagsInputItemText />
        <TagsInputItemDelete v-if="!disabled" />
      </TagsInputItem>

      <TagsInputInput
        :id="id"
        v-model="inputText"
        :placeholder="placeholder"
        :disabled="disabled || !canAddMore"
        @keydown="handleKeydown"
        @blur="emit('blur')"
      />
    </TagsInput>

    <div v-if="remainingSuggestions.length > 0 && canAddMore && !disabled" class="flex flex-wrap items-center gap-1.5">
      <Badge
        v-for="item in remainingSuggestions"
        :key="item"
        variant="outline"
        class="cursor-pointer gap-1 transition-colors hover:bg-accent"
        @click="addSuggestion(item)"
      >
        <Plus data-icon="inline-start" />
        {{ item }}
      </Badge>
    </div>
  </div>
</template>
