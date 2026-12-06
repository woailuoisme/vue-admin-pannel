<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { CheckCheck, Download, RotateCcw } from '@lucide/vue'
import { ErrorAlert } from '@/components/feedback'
import { notify } from '@/components/notification'
import { AdaptiveOverlay } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { extractErrorMessage } from '@/lib/api-error'
import { useDataTableContext } from '../context'
import { exportServerTable } from './api'
import { deriveServerExportColumns } from './columns'
import type { TableExportColumnOption, TableExportFormat, TableExportScope } from './types'
import { m } from '@/paraglide/messages'

const open = defineModel<boolean>('open', { default: false })

const { initialScope = 'filtered' } = defineProps<{
  initialScope?: TableExportScope
}>()

const ctx = useDataTableContext()
const idPrefix = useId()

const format = shallowRef<TableExportFormat>('xlsx')
const scope = shallowRef<TableExportScope>('filtered')
const columns = shallowRef<TableExportColumnOption[]>([])
const exporting = shallowRef(false)
const errorMessage = shallowRef<string | null>(null)
let abortController: AbortController | null = null

function abortInFlightExport() {
  if (abortController) {
    abortController.abort()
    abortController = null
  }
}

onScopeDispose(abortInFlightExport)

const exportConfig = computed(() => ctx.serverExport())
const selectedCount = computed(() => ctx.list.selectedIds.value.length)
const formats = computed<readonly TableExportFormat[]>(() => exportConfig.value?.formats ?? ['xlsx', 'csv'])
const selectedColumns = computed(() => columns.value.filter((col) => col.selected && col.label.trim().length > 0))
const allSelected = computed(() => columns.value.length > 0 && columns.value.every((col) => col.selected))

function resetColumnSelections() {
  const derived = deriveServerExportColumns(ctx.list.table)
  const hasVisible = derived.some((col) => col.visible)
  columns.value = derived.map((col) => ({
    key: col.key,
    originalLabel: col.label,
    label: col.label,
    selected: hasVisible ? col.visible : true,
  }))
}

watch(
  open,
  (isOpen) => {
    if (!isOpen) {
      abortInFlightExport()
      return
    }
    errorMessage.value = null
    format.value = formats.value[0] ?? 'xlsx'
    scope.value = initialScope === 'selected' && selectedCount.value === 0 ? 'filtered' : initialScope
    resetColumnSelections()
  },
  { immediate: true },
)

watch(selectedCount, (count) => {
  if (open.value && scope.value === 'selected' && count === 0) {
    scope.value = 'filtered'
  }
})

function selectAllColumns() {
  columns.value = columns.value.map((col) => ({
    key: col.key,
    originalLabel: col.originalLabel,
    label: col.label,
    selected: true,
  }))
}

function toggleColumn(key: string, next: boolean) {
  columns.value = columns.value.map((col) =>
    col.key === key ? { key: col.key, originalLabel: col.originalLabel, label: col.label, selected: next } : col,
  )
}

function updateColumnLabel(key: string, value: string | number) {
  const nextLabel = String(value)
  columns.value = columns.value.map((col) =>
    col.key === key
      ? { key: col.key, originalLabel: col.originalLabel, label: nextLabel, selected: col.selected }
      : col,
  )
}

function onScopeChange(value: unknown) {
  if (value === 'filtered' || value === 'all' || (value === 'selected' && selectedCount.value > 0)) {
    scope.value = value
  }
}

function onFormatChange(value: unknown) {
  if (value === 'xlsx' || value === 'csv') {
    format.value = value
  }
}

async function handleExport(requestClose: () => void) {
  if (selectedColumns.value.length === 0 || exporting.value) return
  const cfg = exportConfig.value
  if (!cfg) return

  abortInFlightExport()
  abortController = new AbortController()
  const { signal } = abortController
  exporting.value = true
  errorMessage.value = null

  const sorting = ctx.list.sorting.value.map((s) => ({ id: s.id, desc: s.desc }))
  const payload = {
    format: format.value,
    scope: scope.value,
    sorting,
    ...(scope.value === 'selected' ? { ids: [...ctx.list.selectedIds.value] } : {}),
    ...(scope.value === 'filtered'
      ? {
          search: ctx.list.search.value.trim() || undefined,
          filters: { ...ctx.list.filters.value },
        }
      : {}),
    columns: selectedColumns.value.map((col) => ({
      key: col.key,
      label: col.label.trim(),
    })),
  }

  try {
    const resource = cfg.resource || ctx.list.resource
    const fallbackFilename = cfg.filename || ctx.list.resource
    await exportServerTable(resource, payload, fallbackFilename, signal)
    if (signal.aborted) return
    notify.success(m.table_export_success())
    requestClose()
  } catch (error) {
    if (signal.aborted || (error as { name?: unknown })?.name === 'AbortError') return
    errorMessage.value = extractErrorMessage(error, m.table_export_failed())
  } finally {
    abortController = null
    exporting.value = false
  }
}
</script>

<template>
  <AdaptiveOverlay
    v-model:open="open"
    :title="m.table_export_title()"
    :description="m.table_export_description()"
    :options="{ presentation: 'dialog', size: 'lg', scrollable: 'body', responsive: 'drawer' }"
    :busy="exporting"
  >
    <div class="flex flex-col gap-5">
      <ErrorAlert
        v-if="errorMessage"
        :title="m.table_export_failed()"
        :description="errorMessage"
        :show-retry="false"
      />

      <FieldGroup>
        <Field>
          <FieldTitle :id="`${idPrefix}-format-label`">{{ m.table_export_format_label() }}</FieldTitle>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            :aria-labelledby="`${idPrefix}-format-label`"
            :model-value="format"
            @update:model-value="onFormatChange"
          >
            <ToggleGroupItem v-for="item in formats" :key="item" :value="item">
              {{ item === 'xlsx' ? m.table_export_format_xlsx() : m.table_export_format_csv() }}
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>

        <Field>
          <FieldTitle :id="`${idPrefix}-scope-label`">{{ m.table_export_scope_label() }}</FieldTitle>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            :aria-labelledby="`${idPrefix}-scope-label`"
            :model-value="scope"
            @update:model-value="onScopeChange"
          >
            <ToggleGroupItem v-if="selectedCount > 0" value="selected">
              {{ m.table_export_scope_selected({ count: selectedCount }) }}
            </ToggleGroupItem>
            <ToggleGroupItem value="filtered">
              {{ m.table_export_scope_filtered() }}
            </ToggleGroupItem>
            <ToggleGroupItem value="all">
              {{ m.table_export_scope_all() }}
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>

        <FieldSet>
          <div class="flex items-center justify-between gap-2">
            <div class="flex flex-col gap-0.5">
              <FieldLegend variant="label" class="mb-0">
                {{ m.table_export_columns_title() }}
              </FieldLegend>
              <FieldDescription>
                {{ m.table_export_columns_desc({ count: selectedColumns.length, total: columns.length }) }}
              </FieldDescription>
            </div>
            <div class="flex items-center gap-1">
              <Button v-if="!allSelected" type="button" variant="ghost" size="xs" @click="selectAllColumns">
                <CheckCheck data-icon="inline-start" />
                {{ m.table_export_select_all_columns() }}
              </Button>
              <Button type="button" variant="ghost" size="xs" @click="resetColumnSelections">
                <RotateCcw data-icon="inline-start" />
                {{ m.table_export_reset_columns() }}
              </Button>
            </div>
          </div>

          <ScrollArea class="h-64 rounded-lg border p-3">
            <div class="flex flex-col gap-2.5">
              <div
                v-for="col in columns"
                :key="col.key"
                class="flex flex-col gap-2 rounded-md border bg-card px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <Field orientation="horizontal" class="min-w-0 sm:w-48">
                  <Switch
                    :id="`${idPrefix}-col-${col.key}`"
                    :disabled="exporting"
                    :model-value="col.selected"
                    @update:model-value="(val) => toggleColumn(col.key, Boolean(val))"
                  />
                  <FieldLabel :for="`${idPrefix}-col-${col.key}`" class="truncate font-medium">
                    {{ col.originalLabel }}
                  </FieldLabel>
                </Field>

                <Input
                  :model-value="col.label"
                  :disabled="!col.selected || exporting"
                  :aria-label="m.table_export_column_header_aria({ column: col.originalLabel })"
                  :placeholder="m.table_export_column_header_placeholder()"
                  class="sm:max-w-60"
                  @update:model-value="(val) => updateColumnLabel(col.key, val)"
                />
              </div>
            </div>
          </ScrollArea>
        </FieldSet>
      </FieldGroup>
    </div>

    <template #footer="{ requestClose }">
      <Button type="button" variant="outline" :disabled="exporting" @click="requestClose">
        {{ m.actions_cancel() }}
      </Button>
      <Button type="button" :disabled="exporting || selectedColumns.length === 0" @click="handleExport(requestClose)">
        <Spinner v-if="exporting" data-icon="inline-start" />
        <Download v-else data-icon="inline-start" />
        {{ exporting ? m.table_export_exporting() : m.table_export_submit() }}
      </Button>
    </template>
  </AdaptiveOverlay>
</template>
