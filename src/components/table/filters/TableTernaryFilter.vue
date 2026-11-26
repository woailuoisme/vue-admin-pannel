<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import type { FilterValue } from '@/lib/api-types'
import type { TernaryFilterConfig } from '../types'
import { parseTernaryChoice, serializeTernaryChoice, type TernaryChoice } from './filter-state'

const props = defineProps<{
  filter: TernaryFilterConfig
  modelValue: FilterValue
}>()

const emit = defineEmits<{
  'update:modelValue': [value: FilterValue]
}>()

const { t } = useI18n()

const mode = computed(() => props.filter.mode ?? 'boolean')
const activeChoice = computed<TernaryChoice>(() => parseTernaryChoice(props.modelValue, mode.value))

const choices = computed<{ value: TernaryChoice; label: string }[]>(() => [
  {
    value: 'all',
    label: props.filter.placeholder || t('table.ternary.all'),
  },
  {
    value: 'true',
    label:
      props.filter.trueLabel ||
      (mode.value === 'nullable' ? t('table.ternary.present') : t('table.ternary.yes')),
  },
  {
    value: 'false',
    label:
      props.filter.falseLabel ||
      (mode.value === 'nullable' ? t('table.ternary.blank') : t('table.ternary.no')),
  },
])

function selectChoice(choice: TernaryChoice) {
  emit('update:modelValue', serializeTernaryChoice(choice, mode.value))
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span class="text-xs font-medium text-muted-foreground">{{ filter.label }}</span>
    <div
      role="radiogroup"
      :aria-label="filter.label"
      class="inline-flex w-fit items-center rounded-md border bg-muted/40 p-0.5"
    >
      <Button
        v-for="item in choices"
        :key="item.value"
        type="button"
        size="xs"
        :variant="activeChoice === item.value ? 'secondary' : 'ghost'"
        :aria-pressed="activeChoice === item.value"
        @click="selectChoice(item.value)"
      >
        {{ item.label }}
      </Button>
    </div>
  </div>
</template>
