<script setup lang="ts" generic="TContext = unknown">
import { computed } from 'vue'
import { ActionModalHost, useActionScope, type ActionRunner } from '@/components/action'
import { Skeleton } from '@/components/ui/skeleton'
import { resolveGridColumnsClass, type LayoutGridColumns } from '@/lib/layout-grid'
import { cn } from 'cn'
import { provideDetailListLoading } from './context'

const {
  columns = 1,
  loading = false,
  skeletonCount = 4,
  runner = undefined,
  class: className = undefined,
} = defineProps<{
  columns?: LayoutGridColumns
  loading?: boolean
  skeletonCount?: number
  runner?: ActionRunner<TContext>
  class?: string
}>()

provideDetailListLoading(() => loading)
const { runner: activeRunner, ownsHost } = useActionScope<TContext>(runner)
const gridClass = computed(() => resolveGridColumnsClass(columns))
</script>

<template>
  <div :class="cn('@container w-full', className)" data-slot="detail-list">
    <div v-if="loading && !$slots.default" :class="cn('grid gap-4', gridClass)">
      <div v-for="i in skeletonCount" :key="i" class="flex flex-col gap-2">
        <Skeleton class="h-3.5 w-20" />
        <Skeleton class="h-5 w-full" />
      </div>
    </div>

    <div v-else :class="cn('grid gap-4', gridClass)">
      <slot />
    </div>

    <ActionModalHost v-if="ownsHost" :runner="activeRunner" />
  </div>
</template>
