<script setup lang="ts">
import { computed } from 'vue'
import { resolveGridColumnsClass, resolveSpanClass } from '@/lib/layout-grid'
import { resolveLabel } from '@/lib/reactive'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { cn } from 'cn'
import { RenderSchemaNode, useSchemaDefaultColumns } from '../context'
import type { SchemaFieldsetConfig } from '../types'

const { config } = defineProps<{
  config: SchemaFieldsetConfig
}>()

const defaultColumns = useSchemaDefaultColumns(1)
const labelText = computed(() => resolveLabel(config.label))
const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? defaultColumns))
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
</script>

<template>
  <FieldSet :class="cn('@container col-span-full rounded-lg border p-4', spanClass)">
    <FieldLegend v-if="labelText" class="px-1 text-sm font-semibold">
      {{ labelText }}
    </FieldLegend>
    <div :class="cn('grid gap-4', gridClass)">
      <RenderSchemaNode v-for="(child, idx) in config.children" :key="child.key ?? idx" :node="child" />
    </div>
  </FieldSet>
</template>
