<script setup lang="ts">
import { computed } from 'vue'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '@/lib/layout-grid'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { cn } from 'cn'
import type { FormFieldsetConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const { config } = defineProps<{
  config: FormFieldsetConfig
}>()

const labelText = computed(() => resolveLabel(config.label))
const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? 2))
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
</script>

<template>
  <FieldSet :class="cn('@container col-span-full rounded-lg border p-4', spanClass)">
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
