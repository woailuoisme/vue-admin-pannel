<script setup lang="ts" generic="TRecord extends object = Record<string, unknown>">
import { Skeleton } from '@/components/ui/skeleton'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { cn } from 'cn'
import InfolistNodeRenderer from './InfolistNodeRenderer.vue'
import { resolveInfoGridClass } from './factories'
import type { InfolistNode } from './types'

const props = withDefaults(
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

const showSkeleton = useDelayedLoading(() => props.loading, { delayMs: 150, minDurationMs: 250 })
</script>

<template>
  <div v-if="showSkeleton" :class="cn('grid gap-5', resolveInfoGridClass(columns), props.class)">
    <div v-for="i in columns * 2" :key="i" class="flex flex-col gap-1.5">
      <Skeleton class="h-3.5 w-20" />
      <Skeleton class="h-4 w-36" />
    </div>
  </div>

  <dl v-else-if="record" :class="cn('grid gap-5', resolveInfoGridClass(columns), props.class)">
    <InfolistNodeRenderer
      v-for="(node, idx) in schema"
      :key="node.key ?? idx"
      :node="node as unknown as InfolistNode"
      :record="record as unknown as Record<string, unknown>"
    />
  </dl>
</template>
