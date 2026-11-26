<script setup lang="ts">
import { computed } from 'vue'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { resolveLabel } from '../factories'
import type { SwitchFieldConfig } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  config: SwitchFieldConfig
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  blur: []
}>()

const checked = computed(() => Boolean(props.modelValue))
const inlineText = computed(() => resolveLabel(props.config.inlineLabelText))

function onChange(next: boolean | 'indeterminate') {
  emit('update:modelValue', Boolean(next))
  emit('blur')
}
</script>

<template>
  <label class="flex cursor-pointer items-center gap-2.5 py-1">
    <Checkbox
      v-if="config.kind === 'checkbox'"
      :id="id"
      :model-value="checked"
      :disabled="disabled"
      @update:model-value="onChange"
    />
    <Switch
      v-else
      :id="id"
      :model-value="checked"
      :disabled="disabled"
      @update:model-value="onChange"
    />
    <span v-if="inlineText" class="text-sm leading-none">{{ inlineText }}</span>
  </label>
</template>
