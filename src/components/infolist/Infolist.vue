<script setup lang="ts" generic="TRecord extends object = Record<string, unknown>">
import { computed, h } from 'vue'
import { ActionModalHost, useActionScope } from '@/components/action'
import { EmptyState, ErrorAlert } from '@/components/feedback'
import { provideSchemaActionContext, provideSchemaNodeRenderer } from '@/components/schema'
import { Skeleton } from '@/components/ui/skeleton'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { resolveGridColumnsClass, type LayoutGridColumns } from '@/lib/layout-grid'
import { cn } from 'cn'
import InfolistNodeRenderer from './InfolistNodeRenderer.vue'
import { resolveInfolistNodes } from './builders'
import type { InfolistNode, InfolistNodeInput } from './types'

const {
  schema,
  record = null,
  columns = 1,
  loading = false,
  error = null,
  emptyTitle = undefined,
  emptyDescription = undefined,
  class: className = undefined,
} = defineProps<{
  schema: readonly InfolistNodeInput<TRecord>[]
  record?: TRecord | object | null
  columns?: LayoutGridColumns
  loading?: boolean
  error?: string | Error | null
  emptyTitle?: string
  emptyDescription?: string
  class?: string
}>()

const emit = defineEmits<{
  retry: []
}>()

const showSkeleton = useDelayedLoading(() => loading, { delayMs: 150, minDurationMs: 250 })
const resolvedSchema = computed(() => resolveInfolistNodes(schema))
const gridClass = computed(() => resolveGridColumnsClass(columns))
const skeletonItems = computed(() => (typeof columns === 'number' ? columns : 2) * 2)
const errorMessage = computed(() => (error instanceof Error ? error.message : typeof error === 'string' ? error : ''))

const { runner: infolistActionRunner, ownsHost: ownsActionHost } = useActionScope()

provideSchemaNodeRenderer(
  (child) =>
    h(InfolistNodeRenderer, {
      node: child as InfolistNode,
      record: (record ?? {}) as object,
      hideLabel: false,
    }),
  { defaultColumns: 2 },
)
provideSchemaActionContext(() => (record ?? {}) as Record<string, unknown>)
</script>

<template>
  <div class="@container">
    <div v-if="showSkeleton" :class="cn('grid gap-5', gridClass, className)">
      <div v-for="i in skeletonItems" :key="i" class="flex flex-col gap-1.5">
        <Skeleton class="h-3.5 w-20" />
        <Skeleton class="h-4 w-36" />
      </div>
    </div>

    <ErrorAlert v-else-if="error" :description="errorMessage || undefined" :class="className" @retry="emit('retry')" />

    <div v-else-if="record" :class="cn('grid gap-5', gridClass, className)">
      <InfolistNodeRenderer
        v-for="(node, idx) in resolvedSchema"
        :key="node.key ?? idx"
        :node="node as unknown as InfolistNode"
        :record="record"
      />
    </div>

    <EmptyState
      v-else-if="emptyTitle || emptyDescription"
      :title="emptyTitle"
      :description="emptyDescription"
      :class="className"
    />

    <ActionModalHost v-if="ownsActionHost" :runner="infolistActionRunner" />
  </div>
</template>
