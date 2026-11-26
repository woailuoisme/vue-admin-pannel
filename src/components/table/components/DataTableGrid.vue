<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { FlexRender, type Row } from '@tanstack/vue-table'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from 'cn'
import type { AdminTableFeatures } from '../composables/useResourceTable'
import { useDataTableContext } from '../context'
import DataTableEmptyState from './DataTableEmptyState.vue'
import DataTablePagination from './DataTablePagination.vue'
import { RenderContent } from './RenderContent'

const ctx = useDataTableContext()
const router = useRouter()

const loading = computed(() => ctx.list.query.isPending.value)
const gridConfig = computed(() => ctx.gridConfig?.())

const leafRows = computed<Row<AdminTableFeatures, Record<string, unknown>>[]>(() =>
  ctx.list.table.getRowModel().rows.filter((row) => !row.getIsGrouped()),
)

const gridClass = computed(() => {
  const cols = gridConfig.value?.columns
  const smClass = cols?.sm === 2 ? 'sm:grid-cols-2' : 'grid-cols-1'
  const mdClass =
    cols?.md === 1 ? 'md:grid-cols-1' : cols?.md === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
  const xlClass =
    cols?.xl === 2 ? 'xl:grid-cols-2' : cols?.xl === 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'
  return cn('grid gap-4', smClass, mdClass, xlClass)
})

function findActionCell(row: Row<AdminTableFeatures, Record<string, unknown>>) {
  return row.getVisibleCells().find((cell) => cell.column.id === 'actions')
}

function handleCardClick(event: MouseEvent, original: Record<string, unknown>) {
  const target = event.target as HTMLElement | null
  if (target?.closest('a,button,input,select,[role=checkbox],[role=switch],[role=menuitem]')) {
    return
  }
  if (ctx.onRowClick) {
    ctx.onRowClick(original)
    return
  }
  const url = ctx.recordUrl?.(original)
  if (url) {
    void router.push(url)
  }
}

const isClickable = computed(() => Boolean(ctx.onRowClick || ctx.recordUrl))
</script>

<template>
  <div class="flex flex-col gap-4">
    <div v-if="loading" :class="gridClass">
      <div v-for="n in 6" :key="n" class="flex flex-col gap-3 rounded-lg border bg-card p-4">
        <Skeleton class="h-5 w-2/3" />
        <Skeleton class="h-4 w-1/2" />
        <Skeleton class="h-4 w-full" />
      </div>
    </div>

    <div v-else-if="leafRows.length > 0 && gridConfig" :class="gridClass">
      <div
        v-for="row in leafRows"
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
                  @update:model-value="(val) => row.toggleSelected(Boolean(val))"
                />
              </div>
              <div class="flex min-w-0 flex-col gap-0.5">
                <div class="truncate text-sm font-medium text-foreground">
                  <RenderContent :content="gridConfig.title(row.original)" />
                </div>
                <div v-if="gridConfig.subtitle" class="truncate text-xs text-muted-foreground">
                  <RenderContent :content="gridConfig.subtitle(row.original)" />
                </div>
              </div>
            </div>

            <div v-if="gridConfig.badge" class="shrink-0">
              <RenderContent :content="gridConfig.badge(row.original)" />
            </div>
          </div>

          <div v-if="gridConfig.stack?.length" class="flex flex-col gap-1.5 border-t pt-2.5">
            <div
              v-for="(field, idx) in gridConfig.stack"
              :key="idx"
              class="flex items-center justify-between gap-2 text-xs"
            >
              <span v-if="field.label" class="text-muted-foreground">{{ field.label }}</span>
              <span class="font-medium text-foreground">
                <RenderContent :content="field.render(row.original)" />
              </span>
            </div>
          </div>
        </div>

        <div
          v-if="findActionCell(row)"
          class="flex items-center justify-end border-t pt-2"
          @click.stop
        >
          <FlexRender
            :render="findActionCell(row)!.column.columnDef.cell"
            :props="findActionCell(row)!.getContext()"
          />
        </div>
      </div>
    </div>

    <div v-else class="rounded-lg border bg-card py-10">
      <DataTableEmptyState />
    </div>

    <DataTablePagination />
  </div>
</template>
