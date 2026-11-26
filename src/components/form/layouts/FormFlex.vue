<script setup lang="ts">
import { computed } from 'vue'
import { cn } from 'cn'
import { resolveSpanClass } from '../factories'
import type { FormFlexConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const props = defineProps<{
  config: FormFlexConfig
}>()

const breakpointClass = computed(() => {
  switch (props.config.from) {
    case 'sm':
      return 'flex-col sm:flex-row sm:items-start'
    case 'lg':
      return 'flex-col lg:flex-row lg:items-start'
    default:
      return 'flex-col md:flex-row md:items-start'
  }
})

const gapClass = computed(() => {
  if (props.config.gap === 'sm') return 'gap-2'
  if (props.config.gap === 'lg') return 'gap-6'
  return 'gap-4'
})

const spanClass = computed(() => resolveSpanClass(props.config.columnSpan))
</script>

<template>
  <div :class="cn('col-span-full flex [&>*]:flex-1', breakpointClass, gapClass, spanClass)">
    <SchemaNodeRenderer
      v-for="(child, idx) in config.children"
      :key="child.key ?? idx"
      :node="child"
    />
  </div>
</template>
