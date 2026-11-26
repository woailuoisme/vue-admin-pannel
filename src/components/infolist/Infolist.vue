<script setup lang="ts" generic="TRecord extends object = Record<string, unknown>">
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import InfolistNodeRenderer from './InfolistNodeRenderer.vue'
import { resolveInfoGridClass } from './factories'
import type { InfolistNode } from './types'

withDefaults(
  defineProps<{
    schema: readonly InfolistNode<TRecord>[]
    record?: TRecord | null
    columns?: 1 | 2 | 3 | 4
    loading?: boolean
    class?: string
  }>(),
  {
    record: null,
    columns: 1,
    loading: false,
    class: undefined,
  },
)
</script>

<template>
  <div v-if="loading" class="flex flex-col gap-4">
    <Skeleton class="h-24 w-full rounded-xl" />
    <Skeleton class="h-44 w-full rounded-xl" />
  </div>

  <dl v-else-if="record" :class="cn('grid gap-5', resolveInfoGridClass(columns), $props.class)">
    <InfolistNodeRenderer
      v-for="(node, idx) in schema"
      :key="node.key ?? idx"
      :node="node as unknown as InfolistNode"
      :record="record as unknown as Record<string, unknown>"
    />
  </dl>
</template>
