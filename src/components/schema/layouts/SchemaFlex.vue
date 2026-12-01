<script setup lang="ts">
import { computed } from 'vue'
import { resolveSpanClass } from '@/lib/layout-grid'
import { cn } from 'cn'
import { RenderSchemaNode } from '../context'
import type { SchemaFlexConfig } from '../types'

const { config } = defineProps<{
  config: SchemaFlexConfig
}>()

const breakpointClass = computed(() => {
  switch (config.from) {
    case 'sm':
      return 'flex-col @sm:flex-row @sm:items-start'
    case 'lg':
      return 'flex-col @lg:flex-row @lg:items-start'
    default:
      return 'flex-col @md:flex-row @md:items-start'
  }
})

const gapClass = computed(() => {
  if (config.gap === 'sm') return 'gap-2'
  if (config.gap === 'lg') return 'gap-6'
  return 'gap-4'
})

const spanClass = computed(() => resolveSpanClass(config.columnSpan))
</script>

<template>
  <div :class="cn('@container col-span-full', spanClass)">
    <div :class="cn('flex [&>*]:flex-1', breakpointClass, gapClass)">
      <RenderSchemaNode
        v-for="(child, idx) in config.children"
        :key="child.key ?? idx"
        :node="child"
      />
    </div>
  </div>
</template>
