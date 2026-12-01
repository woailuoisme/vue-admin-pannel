<script setup lang="ts">
import { computed } from 'vue'
import { resolveGridColumnsClass, resolveSpanClass } from '@/lib/layout-grid'
import { cn } from 'cn'
import { RenderSchemaNode } from '../context'
import type { SchemaGridConfig } from '../types'

const { config } = defineProps<{
  config: SchemaGridConfig
}>()

const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? 2))
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
</script>

<template>
  <div :class="cn('@container col-span-full', spanClass)">
    <div :class="cn('grid gap-4', gridClass)">
      <RenderSchemaNode
        v-for="(child, idx) in config.children"
        :key="child.key ?? idx"
        :node="child"
      />
    </div>
  </div>
</template>
