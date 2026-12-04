<script setup lang="ts">
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'

const {
  control,
  modelValue,
  disabled = false,
  ariaLabel,
} = defineProps<{
  control: 'switch' | 'checkbox'
  modelValue: boolean
  disabled?: boolean
  ariaLabel: string
}>()

const emit = defineEmits<{
  toggle: [nextValue: boolean]
}>()

function handleToggle(val: unknown) {
  if (disabled) return
  const next = Boolean(val)
  if (next === modelValue) return
  emit('toggle', next)
}
</script>

<template>
  <div class="inline-flex items-center" @click.stop>
    <Switch
      v-if="control === 'switch'"
      :model-value="modelValue"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @update:model-value="handleToggle"
    />
    <Checkbox
      v-else
      :model-value="modelValue"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @update:model-value="handleToggle"
    />
  </div>
</template>
