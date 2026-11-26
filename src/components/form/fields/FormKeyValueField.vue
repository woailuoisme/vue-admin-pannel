<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { resolveLabel } from '../factories'
import type { KeyValueFieldConfig } from '../types'

interface KeyValueEntryRow {
  rowId: number
  key: string
  value: string
}

const props = defineProps<{
  id: string
  modelValue: unknown
  config: KeyValueFieldConfig
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: Record<string, string>]
  blur: []
}>()

const { t } = useI18n()

let nextRowId = 1
const rows = ref<KeyValueEntryRow[]>([])

function objectToRows(record: unknown): KeyValueEntryRow[] {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return []
  return Object.entries(record as Record<string, unknown>).map(([k, v]) => ({
    rowId: nextRowId++,
    key: k,
    value: v == null ? '' : String(v),
  }))
}

function rowsToObject(list: readonly KeyValueEntryRow[]): Record<string, string> {
  const result: Record<string, string> = {}
  for (const row of list) {
    const k = row.key.trim()
    if (k) {
      result[k] = row.value
    }
  }
  return result
}

watch(
  () => props.modelValue,
  (external) => {
    const incomingObj =
      external && typeof external === 'object' && !Array.isArray(external)
        ? (external as Record<string, unknown>)
        : {}
    const currentSerialized = JSON.stringify(rowsToObject(rows.value))
    const externalSerialized = JSON.stringify(
      Object.fromEntries(
        Object.entries(incomingObj).map(([k, v]) => [k, v == null ? '' : String(v)]),
      ),
    )
    if (currentSerialized !== externalSerialized) {
      rows.value = objectToRows(external)
    }
  },
  { immediate: true, deep: true },
)

const duplicateKeys = computed(() => {
  const counts = new Map<string, number>()
  for (const row of rows.value) {
    const trimmed = row.key.trim()
    if (!trimmed) continue
    counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1)
  }
  return new Set([...counts.entries()].filter(([, cnt]) => cnt > 1).map(([k]) => k))
})

const canEditKeys = computed(() => !props.disabled && props.config.editableKeys !== false)
const canEditValues = computed(() => !props.disabled && props.config.editableValues !== false)
const canAdd = computed(() => !props.disabled && props.config.addable !== false)
const canDelete = computed(() => !props.disabled && props.config.deletable !== false)

function commitRows() {
  emit('update:modelValue', rowsToObject(rows.value))
  emit('blur')
}

function addRow() {
  if (!canAdd.value) return
  rows.value = [...rows.value, { rowId: nextRowId++, key: '', value: '' }]
}

function removeRow(idx: number) {
  if (!canDelete.value) return
  rows.value = rows.value.filter((_, i) => i !== idx)
  commitRows()
}

function moveRow(idx: number, delta: -1 | 1) {
  if (props.disabled) return
  const target = idx + delta
  if (target < 0 || target >= rows.value.length) return
  const next = [...rows.value]
  const cur = next[idx]!
  next[idx] = next[target]!
  next[target] = cur
  rows.value = next
  commitRows()
}

function updateRow(idx: number, field: 'key' | 'value', val: string | number) {
  const row = rows.value[idx]
  if (!row) return
  row[field] = String(val)
  commitRows()
}
</script>

<template>
  <div :id="id" class="flex flex-col gap-2">
    <div class="overflow-hidden rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{{ resolveLabel(config.keyLabel) || t('infolist.keyHeader') }}</TableHead>
            <TableHead>{{
              resolveLabel(config.valueLabel) || t('infolist.valueHeader')
            }}</TableHead>
            <TableHead v-if="canDelete || config.reorderable" class="w-24 text-right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-if="rows.length === 0">
            <TableCell
              :colspan="canDelete || config.reorderable ? 3 : 2"
              class="py-6 text-center text-xs text-muted-foreground"
            >
              {{ t('table.emptyTitle') }}
            </TableCell>
          </TableRow>
          <TableRow v-for="(row, idx) in rows" :key="row.rowId">
            <TableCell class="align-top">
              <Input
                :model-value="row.key"
                :disabled="!canEditKeys"
                :placeholder="resolveLabel(config.keyPlaceholder)"
                :aria-invalid="duplicateKeys.has(row.key.trim()) ? true : undefined"
                class="h-8 font-mono text-xs"
                @update:model-value="(val) => updateRow(idx, 'key', val)"
              />
            </TableCell>
            <TableCell class="align-top">
              <Input
                :model-value="row.value"
                :disabled="!canEditValues"
                :placeholder="resolveLabel(config.valuePlaceholder)"
                class="h-8 text-xs"
                @update:model-value="(val) => updateRow(idx, 'value', val)"
              />
            </TableCell>
            <TableCell v-if="canDelete || config.reorderable" class="text-right">
              <div class="inline-flex items-center gap-0.5">
                <template v-if="config.reorderable">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    :disabled="disabled || idx === 0"
                    :aria-label="t('table.moveUp')"
                    @click="moveRow(idx, -1)"
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    :disabled="disabled || idx === rows.length - 1"
                    :aria-label="t('table.moveDown')"
                    @click="moveRow(idx, 1)"
                  >
                    <ArrowDown />
                  </Button>
                </template>
                <Button
                  v-if="canDelete"
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  :aria-label="t('actions.delete')"
                  @click="removeRow(idx)"
                >
                  <Trash2 />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>

    <span v-if="duplicateKeys.size > 0" class="text-xs text-destructive">
      {{ t('form.duplicateKeyError') }}
    </span>

    <div v-if="canAdd">
      <Button type="button" variant="outline" size="sm" @click="addRow">
        <Plus data-icon="inline-start" />
        {{ resolveLabel(config.addLabel) || t('form.addRow') }}
      </Button>
    </div>
  </div>
</template>
