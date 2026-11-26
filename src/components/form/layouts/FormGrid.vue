<script setup lang="ts">
import { computed } from 'vue'
import { cn } from 'cn'
import { resolveGridColumnsClass, resolveSpanClass } from '../factories'
import type { FormGridConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const props = defineProps<{
  config: FormGridConfig
}>()

const gridClass = computed(() => resolveGridColumnsClass(props.config.columns ?? 2))
const spanClass = computed(() => resolveSpanClass(props.config.columnSpan))
</script>

<template>
  <div :class="cn('grid gap-4', gridClass, spanClass)">
    <SchemaNodeRenderer
      v-for="(child, idx) in config.children"
      :key="child.key ?? idx"
      :node="child"
    />
  </div>
</template>
