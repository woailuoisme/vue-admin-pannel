<script setup lang="ts">
import { computed, useId } from 'vue'
import { Field, FieldTitle } from '@/components/ui/field'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/reactive'
import type { TernaryFilterConfig } from '../types'
import { parseTernaryChoice, resolveTernaryLabels, serializeTernaryChoice, type TernaryChoice } from './filter-state'
import { m } from '@/paraglide/messages'

const { filter } = defineProps<{
  filter: TernaryFilterConfig
}>()

const modelValue = defineModel<FilterValue>()

const titleId = useId()
const filterLabel = computed(() => resolveLabel(filter.label))
const mode = computed(() => filter.mode ?? 'boolean')
const activeChoice = computed<TernaryChoice>(() => parseTernaryChoice(modelValue.value, mode.value))

const choices = computed<{ value: TernaryChoice; label: string }[]>(() => {
  const { trueLabel, falseLabel } = resolveTernaryLabels(filter)
  return [
    {
      value: 'all',
      label: resolveLabel(filter.placeholder) || m.table_ternary_all(),
    },
    {
      value: 'true',
      label: trueLabel,
    },
    {
      value: 'false',
      label: falseLabel,
    },
  ]
})

function selectChoice(choice: unknown) {
  if (choice !== 'all' && choice !== 'true' && choice !== 'false') return
  modelValue.value = serializeTernaryChoice(choice, mode.value)
}
</script>

<template>
  <Field class="gap-2">
    <FieldTitle :id="titleId" class="text-xs font-medium text-muted-foreground">{{ filterLabel }}</FieldTitle>
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      :aria-label="filterLabel"
      :aria-labelledby="titleId"
      :model-value="activeChoice"
      @update:model-value="selectChoice"
    >
      <ToggleGroupItem v-for="item in choices" :key="item.value" :value="item.value">
        {{ item.label }}
      </ToggleGroupItem>
    </ToggleGroup>
  </Field>
</template>
