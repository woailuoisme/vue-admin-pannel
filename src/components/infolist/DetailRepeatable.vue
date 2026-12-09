<script setup lang="ts" generic="TItem extends object = Record<string, unknown>">
import { computed } from 'vue'
import { EmptyState } from '@/components/feedback'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { resolveGridColumnsClass, type LayoutColumnSpan, type LayoutGridColumns } from '@/lib/layout-grid'
import { resolvePathValue } from '@/lib/path'
import { cn } from 'cn'
import DetailItem from './DetailItem.vue'
import { m } from '@/paraglide/messages'

export interface DetailRepeatableColumn<TItem extends object = Record<string, unknown>> {
  key: keyof TItem & string
  label: string
  align?: 'start' | 'center' | 'end'
  format?: (item: TItem, value: unknown) => string
}

const {
  items,
  label = undefined,
  layout = 'cards',
  columns = 2,
  tableColumns = undefined,
  emptyText = undefined,
  span = undefined,
  class: className = undefined,
} = defineProps<{
  items: readonly TItem[]
  label?: string
  layout?: 'cards' | 'table'
  columns?: LayoutGridColumns
  tableColumns?: readonly DetailRepeatableColumn<TItem>[]
  emptyText?: string
  span?: LayoutColumnSpan
  class?: string
}>()

const gridClass = computed(() => resolveGridColumnsClass(columns))
const emptyMessage = computed(() => emptyText || m.table_empty_title())

function alignClass(align?: 'start' | 'center' | 'end'): string {
  if (align === 'end') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

function resolveRowKey(item: TItem, idx: number): string {
  const id = (item as { id?: unknown }).id
  return id != null ? String(id) : String(idx)
}

function formatFallbackCell(col: DetailRepeatableColumn<TItem>, item: TItem): string {
  const raw = resolvePathValue(item as Record<string, unknown>, col.key)
  if (col.format) return col.format(item, raw)
  if (raw === null || raw === undefined || raw === '') return '—'
  return typeof raw === 'object' ? JSON.stringify(raw) : String(raw)
}
</script>

<template>
  <DetailItem :label="label" :span="span" :class="className">
    <div class="w-full min-w-0">
      <EmptyState v-if="items.length === 0" :description="emptyMessage" class="border py-6" />

      <div v-else-if="layout === 'table' && tableColumns" class="overflow-hidden rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead v-for="col in tableColumns" :key="col.key" :class="alignClass(col.align)">
                {{ col.label }}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="(item, rowIdx) in items" :key="resolveRowKey(item, rowIdx)">
              <TableCell v-for="col in tableColumns" :key="col.key" :class="alignClass(col.align)">
                <slot
                  :name="`cell-${col.key}`"
                  :item="item"
                  :value="resolvePathValue(item as Record<string, unknown>, col.key)"
                  :index="rowIdx"
                >
                  <span class="text-sm text-foreground">
                    {{ formatFallbackCell(col, item) }}
                  </span>
                </slot>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div v-else class="@container">
        <div :class="cn('grid gap-3', gridClass)">
          <Card v-for="(item, rowIdx) in items" :key="resolveRowKey(item, rowIdx)" size="sm" class="bg-muted/20">
            <CardContent class="flex flex-col gap-3">
              <slot name="item" :item="item" :index="rowIdx" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  </DetailItem>
</template>
