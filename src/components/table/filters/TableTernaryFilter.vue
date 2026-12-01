<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/layout-grid'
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

const filterLabel = computed(() => resolveLabel(props.filter.label))
const mode = computed(() => props.filter.mode ?? 'boolean')
const activeChoice = computed<TernaryChoice>(() => parseTernaryChoice(props.modelValue, mode.value))

const choices = computed<{ value: TernaryChoice; label: string }[]>(() => [
  {
    value: 'all',
    label: resolveLabel(props.filter.placeholder) || t('table.ternary.all'),
  },
  {
    value: 'true',
    label:
      resolveLabel(props.filter.trueLabel) ||
      (mode.value === 'nullable' ? t('table.ternary.present') : t('table.ternary.yes')),
  },
  {
    value: 'false',
    label:
      resolveLabel(props.filter.falseLabel) ||
      (mode.value === 'nullable' ? t('table.ternary.blank') : t('table.ternary.no')),
  },
])

function selectChoice(choice: unknown) {
  if (choice !== 'all' && choice !== 'true' && choice !== 'false') return
  emit('update:modelValue', serializeTernaryChoice(choice, mode.value))
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span class="text-xs font-medium text-muted-foreground">{{ filterLabel }}</span>
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      :aria-label="filterLabel"
      :model-value="activeChoice"
      @update:model-value="selectChoice"
    >
      <ToggleGroupItem v-for="item in choices" :key="item.value" :value="item.value">
        {{ item.label }}
      </ToggleGroupItem>
    </ToggleGroup>
  </div>
</template>
