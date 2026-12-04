<script setup lang="ts">
import { computed, inject } from 'vue'
import { routerKey } from 'vue-router'
import { FlexRender } from '@tanstack/vue-table'
import { useI18n } from 'vue-i18n'
import { RenderVNode } from '@/components/schema'
import { ErrorAlert } from '@/components/feedback'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useDelayedLoading } from '@/composables/useDelayedLoading'
import { resolveGridColumnsClass } from '@/lib/layout-grid'
import { cn } from 'cn'
import { useDataTableContext } from '../context'
import { handleTableRowActivation } from '../utils/row-click'
import DataTableEmptyState from './DataTableEmptyState.vue'
import DataTablePagination from './DataTablePagination.vue'

const ctx = useDataTableContext()
const router = inject(routerKey, null)
const { t } = useI18n()

const loading = computed(() => ctx.list.query.isPending.value)
const showLoadingSkeleton = useDelayedLoading(loading, { delayMs: 150, minDurationMs: 250 })
const fetching = computed(() => ctx.list.query.isFetching.value)
const isError = computed(() => ctx.list.query.isError.value)
const errorMessage = computed(() => {
  const err = ctx.list.query.error.value
  return err instanceof Error ? err.message : undefined
})
const gridConfig = computed(() => ctx.gridConfig?.())

const leafRowCards = computed(() =>
  ctx.list.table
    .getRowModel()
    .rows.filter((row) => !row.getIsGrouped())
    .map((row) => ({
      row,
      actionCell: row.getVisibleCells().find((cell) => cell.column.id === 'actions'),
    })),
)

const gridClass = computed(() => {
  const cols = gridConfig.value?.columns
  return cn(
    'grid gap-4',
    resolveGridColumnsClass(
      {
        default: 1,
        ...(cols?.sm ? { sm: cols.sm } : {}),
        md: cols?.md ?? 2,
        xl: cols?.xl ?? 3,
      },
      'viewport',
    ),
  )
})

function handleCardClick(event: MouseEvent, original: Record<string, unknown>) {
  handleTableRowActivation(event, original, ctx, router)
}

const isClickable = computed(() => Boolean(ctx.onRowClick || ctx.recordUrl))
</script>

<template>
  <div class="flex flex-col gap-4">
    <ErrorAlert v-if="isError" :description="errorMessage" :retrying="fetching" @retry="ctx.list.refetch()" />

    <div v-if="showLoadingSkeleton" :class="gridClass">
      <div v-for="n in 6" :key="n" class="flex flex-col gap-3 rounded-lg border bg-card p-4">
        <Skeleton class="h-5 w-2/3" />
        <Skeleton class="h-4 w-1/2" />
        <Skeleton class="h-4 w-full" />
      </div>
    </div>

    <div v-else-if="leafRowCards.length > 0 && gridConfig" :class="gridClass">
      <div
        v-for="{ row, actionCell } in leafRowCards"
        :key="row.id"
        :data-state="row.getIsSelected() ? 'selected' : undefined"
        :class="
          cn(
            'flex flex-col justify-between gap-3 rounded-lg border bg-card p-4 transition-colors data-[state=selected]:border-primary data-[state=selected]:bg-primary/5',
            isClickable && 'cursor-pointer hover:bg-muted/40',
          )
        "
        @click="handleCardClick($event, row.original)"
      >
        <div class="flex flex-col gap-3">
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-start gap-2.5">
              <div v-if="row.getCanSelect()" class="pt-0.5" @click.stop>
                <Checkbox
                  :model-value="row.getIsSelected()"
                  :aria-label="t('table.selectRow')"
                  @update:model-value="(val) => row.toggleSelected(Boolean(val))"
                />
              </div>
              <div class="flex min-w-0 flex-col gap-0.5">
                <div class="truncate text-sm font-medium text-foreground">
                  <RenderVNode :vnode="gridConfig.title(row.original)" />
                </div>
                <div v-if="gridConfig.subtitle" class="truncate text-xs text-muted-foreground">
                  <RenderVNode :vnode="gridConfig.subtitle(row.original)" />
                </div>
              </div>
            </div>

            <div v-if="gridConfig.badge" class="shrink-0">
              <RenderVNode :vnode="gridConfig.badge(row.original)" />
            </div>
          </div>

          <template v-if="gridConfig.stack?.length">
            <Separator />
            <div class="flex flex-col gap-1.5">
              <div
                v-for="(field, idx) in gridConfig.stack"
                :key="idx"
                class="flex items-center justify-between gap-2 text-xs"
              >
                <span v-if="field.label" class="text-muted-foreground">{{ field.label }}</span>
                <span class="font-medium text-foreground">
                  <RenderVNode :vnode="field.render(row.original)" />
                </span>
              </div>
            </div>
          </template>
        </div>

        <template v-if="actionCell">
          <Separator />
          <div class="flex items-center justify-end" @click.stop>
            <FlexRender :cell="actionCell" />
          </div>
        </template>
      </div>
    </div>

    <div v-else-if="!isError" class="rounded-lg border bg-card py-10">
      <DataTableEmptyState />
    </div>

    <DataTablePagination v-if="!isError || leafRowCards.length > 0" />
  </div>
</template>
