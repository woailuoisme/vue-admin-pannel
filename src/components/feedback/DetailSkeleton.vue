<script setup lang="ts">
import { Skeleton } from '@/components/ui/skeleton'

withDefaults(
  defineProps<{
    withMap?: boolean
    rows?: number
  }>(),
  {
    withMap: true,
    rows: 3,
  },
)
</script>

<template>
  <div class="flex flex-col gap-5" data-slot="detail-skeleton">
    <!-- 顶部状态与操作区占位 -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
      <div class="flex flex-col gap-2">
        <div class="flex items-center gap-2">
          <Skeleton class="h-6 w-36" />
          <Skeleton class="h-5 w-16 rounded-full" />
        </div>
        <Skeleton class="h-3.5 w-48" />
      </div>
      <div class="flex items-center gap-2">
        <Skeleton class="h-8 w-20 rounded-md" />
        <Skeleton class="h-8 w-20 rounded-md" />
      </div>
    </div>

    <!-- 2 列 Key-Value 信息区占位 -->
    <div class="grid gap-4 sm:grid-cols-2">
      <div v-for="i in 4" :key="`kv-${i}`" class="flex flex-col gap-1.5">
        <Skeleton class="h-3 w-20" />
        <Skeleton class="h-4 w-40" />
      </div>
      <div class="flex flex-col gap-1.5 sm:col-span-2">
        <Skeleton class="h-3 w-24" />
        <Skeleton class="h-4 w-3/4" />
      </div>
    </div>

    <!-- 明细行表占位 -->
    <div class="flex flex-col gap-2 rounded-lg border p-3">
      <div
        v-for="r in rows"
        :key="`row-${r}`"
        class="flex items-center justify-between gap-4 py-1.5"
      >
        <div class="flex flex-col gap-1">
          <Skeleton class="h-4 w-36" />
          <Skeleton class="h-3 w-24" />
        </div>
        <Skeleton class="h-4 w-20" />
      </div>
    </div>

    <!-- 可选地图路由卡片占位 -->
    <Skeleton v-if="withMap" class="h-[220px] w-full rounded-lg" />
  </div>
</template>
