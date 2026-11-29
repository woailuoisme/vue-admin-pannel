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
</script>

<template>
  <div class="inline-flex items-center" @click.stop>
    <Switch
      v-if="control === 'switch'"
      :model-value="modelValue"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @update:model-value="(val) => emit('toggle', Boolean(val))"
    />
    <Checkbox
      v-else
      :model-value="modelValue"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @update:model-value="(val) => emit('toggle', Boolean(val))"
    />
  </div>
</template>
