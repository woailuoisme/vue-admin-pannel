<script setup lang="ts">
import { computed } from 'vue'
import { RotateCcw, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { isFilterAndGroup, type FilterValue } from '@/lib/api-types'
import { useDataTableContext } from '../context'
import { isSelectFilter, isTernaryFilter, parseTernaryChoice } from '../filters/filter-state'
import type { QueryBuilderConstraint, TableFilterConfig } from '../types'

interface ActiveChip {
  id: string
  label: string
  valueLabel: string
  onRemove: () => void
}

const ctx = useDataTableContext()
const { t } = useI18n()

function formatTernaryValue(
  filter: Extract<TableFilterConfig, { kind: 'ternary' }>,
  val: FilterValue,
): string {
  const mode = filter.mode ?? 'boolean'
  const choice = parseTernaryChoice(val, mode)
  if (choice === 'true') {
    return (
      filter.trueLabel ||
      (mode === 'nullable' ? t('table.ternary.present') : t('table.ternary.yes'))
    )
  }
  if (choice === 'false') {
    return (
      filter.falseLabel || (mode === 'nullable' ? t('table.ternary.blank') : t('table.ternary.no'))
    )
  }
  return String(val)
}

function formatQueryValue(raw: string, constraint?: QueryBuilderConstraint): string {
  if (raw === 'isNull:true') return t('table.queryBuilder.ops.isEmpty')
  if (raw === 'isNull:false') return t('table.queryBuilder.ops.isNotEmpty')
  if (raw.startsWith('>=')) return `>= ${raw.slice(2)}`
  if (raw.startsWith('<=')) return `<= ${raw.slice(2)}`
  if (raw.startsWith('<>')) return `!= ${raw.slice(2)}`
  if (raw.startsWith('==')) return `= ${raw.slice(2)}`
  if (raw.startsWith('^=')) return `${t('table.queryBuilder.ops.startsWith')} "${raw.slice(2)}"`
  if (raw.startsWith('$=')) return `${t('table.queryBuilder.ops.endsWith')} "${raw.slice(2)}"`
  if (raw.startsWith('!~')) return `${t('table.queryBuilder.ops.notContains')} "${raw.slice(2)}"`
  if (raw.startsWith('>')) return `> ${raw.slice(1)}`
  if (raw.startsWith('<')) return `< ${raw.slice(1)}`
  if (raw.startsWith('~')) return raw.slice(1)
  if (constraint?.type === 'select') {
    return constraint.options?.find((opt) => opt.value === raw)?.label ?? raw
  }
  if (constraint?.type === 'boolean') {
    return raw === 'true' ? t('table.ternary.yes') : t('table.ternary.no')
  }
  return raw
}

const chips = computed<ActiveChip[]>(() => {
  const result: ActiveChip[] = []
  const trimmedSearch = ctx.list.search.value.trim()
  if (trimmedSearch) {
    result.push({
      id: '__search__',
      label: t('table.searchChipLabel'),
      valueLabel: trimmedSearch,
      onRemove: () => ctx.list.setSearch(''),
    })
  }

  const allFilters: readonly TableFilterConfig[] = ctx.filters?.() ?? []
  const tabList = ctx.tabs?.() ?? []
  const directFilterMap = new Map<string, TableFilterConfig>()
  const constraintMap = new Map<string, QueryBuilderConstraint>()

  for (const filter of allFilters) {
    if (filter.kind === 'query-builder') {
      for (const c of filter.constraints) {
        constraintMap.set(c.field, c)
      }
    } else {
      directFilterMap.set(filter.key, filter)
    }
  }

  for (const [key, rawValue] of Object.entries(ctx.list.filters.value)) {
    if (
      rawValue === undefined ||
      rawValue === null ||
      rawValue === '' ||
      (Array.isArray(rawValue) && rawValue.length === 0)
    ) {
      continue
    }

    const filter = directFilterMap.get(key)
    const constraint = constraintMap.get(key)
    const label = filter?.label ?? constraint?.label ?? key

    if (filter?.kind === 'custom') {
      result.push({
        id: `${key}:custom`,
        label,
        valueLabel: filter.formatChipValue ? filter.formatChipValue(rawValue) : String(rawValue),
        onRemove: () => ctx.list.removeFilterValue(key),
      })
      continue
    }

    if (filter && isTernaryFilter(filter)) {
      result.push({
        id: `${key}:${String(rawValue)}`,
        label,
        valueLabel: formatTernaryValue(filter, rawValue),
        onRemove: () => ctx.list.removeFilterValue(key),
      })
      continue
    }

    const values = (
      isFilterAndGroup(rawValue)
        ? rawValue.and
        : Array.isArray(rawValue)
          ? rawValue.map(String)
          : [String(rawValue)]
    ).filter((v) => v !== '')

    for (const val of values) {
      let valueLabel = val
      if (filter && isSelectFilter(filter)) {
        valueLabel = filter.options.find((opt) => opt.value === val)?.label ?? val
      } else if (constraint) {
        valueLabel = formatQueryValue(val, constraint)
      } else {
        const matchedTab = tabList.find((tab) => tab.filterKey === key && String(tab.value) === val)
        if (matchedTab) {
          valueLabel = matchedTab.label
        }
      }

      result.push({
        id: `${key}:${val}`,
        label,
        valueLabel,
        onRemove: () => ctx.list.removeFilterValue(key, val),
      })
    }
  }

  return result
})
</script>

<template>
  <div v-if="chips.length > 0" class="flex flex-wrap items-center gap-2">
    <span class="text-xs text-muted-foreground">{{ t('table.activeFilters') }}:</span>

    <Badge v-for="chip in chips" :key="chip.id" variant="secondary">
      <span>{{ chip.label }}: {{ chip.valueLabel }}</span>
      <button
        type="button"
        class="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        :aria-label="`${t('actions.clear')} ${chip.label}`"
        @click="chip.onRemove"
      >
        <X class="size-3" />
      </button>
    </Badge>

    <Button variant="ghost" size="xs" @click="ctx.list.resetFilters({ keepSorting: true })">
      <RotateCcw data-icon="inline-start" />
      {{ t('table.clearAll') }}
    </Button>
  </div>
</template>
