<script setup lang="ts">
import { computed } from 'vue'
import { resolveGridColumnsClass, resolveSpanClass } from '@/lib/layout-grid'
import { cn } from 'cn'
import type { FormGridConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const { config } = defineProps<{
  config: FormGridConfig
}>()

const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? 2))
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
</script>

<template>
  <div :class="cn('@container col-span-full', spanClass)">
    <div :class="cn('grid gap-4', gridClass)">
      <SchemaNodeRenderer
        v-for="(child, idx) in config.children"
        :key="child.key ?? idx"
        :node="child"
      />
    </div>
  </div>
</template>
