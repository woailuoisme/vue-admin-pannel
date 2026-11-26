<script setup lang="ts">
import { computed } from 'vue'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { cn } from 'cn'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '../factories'
import type { FormFieldsetConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const props = defineProps<{
  config: FormFieldsetConfig
}>()

const labelText = computed(() => resolveLabel(props.config.label))
const gridClass = computed(() => resolveGridColumnsClass(props.config.columns ?? 2))
const spanClass = computed(() => resolveSpanClass(props.config.columnSpan))
</script>

<template>
  <FieldSet :class="cn('col-span-full rounded-lg border p-4', spanClass)">
    <FieldLegend v-if="labelText" class="px-1 text-sm font-semibold">
      {{ labelText }}
    </FieldLegend>
    <div :class="cn('grid gap-4', gridClass)">
      <SchemaNodeRenderer
        v-for="(child, idx) in config.children"
        :key="child.key ?? idx"
        :node="child"
      />
    </div>
  </FieldSet>
</template>
