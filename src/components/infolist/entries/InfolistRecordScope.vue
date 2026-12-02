<script setup lang="ts">
import { h } from 'vue'
import { provideSchemaActionContext, provideSchemaNodeRenderer } from '@/components/schema'
import InfolistNodeRenderer from '../InfolistNodeRenderer.vue'
import type { InfolistNode } from '../types'

const { record } = defineProps<{
  record: Record<string, unknown>
}>()

provideSchemaNodeRenderer(
  (child) =>
    h(InfolistNodeRenderer, {
      node: child as InfolistNode,
      record,
      hideLabel: false,
    }),
  { defaultColumns: 2 },
)
provideSchemaActionContext(() => record)
</script>

<template>
  <slot />
</template>
