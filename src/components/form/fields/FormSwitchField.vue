<script setup lang="ts">
import { computed } from 'vue'
import { resolveLabel } from '@/lib/layout-grid'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import type { SwitchFieldConfig } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: SwitchFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const checked = computed(() => Boolean(modelValue.value))
const inlineText = computed(() => resolveLabel(config.inlineLabelText))

function onChange(next: boolean | 'indeterminate') {
  modelValue.value = Boolean(next)
  emit('blur')
}
</script>

<template>
  <component :is="inlineText ? 'label' : 'div'" class="flex cursor-pointer items-center gap-2.5 py-1">
    <Checkbox
      v-if="config.kind === 'checkbox'"
      :id="id"
      :model-value="checked"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      @update:model-value="onChange"
    />
    <Switch
      v-else
      :id="id"
      :model-value="checked"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      @update:model-value="onChange"
    />
    <span v-if="inlineText" class="text-sm leading-none">{{ inlineText }}</span>
  </component>
</template>
