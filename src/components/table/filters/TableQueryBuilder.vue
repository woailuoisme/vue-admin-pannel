<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { useDebouncer } from '@tanstack/vue-pacer'
import { Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { FilterValue } from '@/lib/api-types'
import { resolveLabel } from '@/lib/layout-grid'
import type { QueryBuilderConstraint, QueryBuilderFilterConfig, QueryBuilderRule } from '../types'
import {
  applyQueryBuilderRules,
  extractQueryBuilderRules,
  getOperatorsForConstraint,
} from './filter-state'

const props = defineProps<{
  filter: QueryBuilderFilterConfig
  workingFilters: Record<string, FilterValue>
}>()

const emit = defineEmits<{
  'update:filters': [nextFilters: Record<string, FilterValue>]
}>()

const { t } = useI18n()

const filterLabel = computed(() => resolveLabel(props.filter.label))
const constraintMap = computed(() => new Map(props.filter.constraints.map((c) => [c.field, c])))

function buildSignature(rules: readonly QueryBuilderRule[]): string {
  return rules
    .filter(
      (r) => r.operator === 'isNull:true' || r.operator === 'isNull:false' || r.value.trim() !== '',
    )
    .map((r) => `${r.field}|${r.operator}|${r.value.trim()}`)
    .join(';')
}

const localRules = shallowRef<QueryBuilderRule[]>(
  extractQueryBuilderRules(props.workingFilters, props.filter.constraints),
)

let ruleSeq = localRules.value.length + 1
let lastCommittedSignature = buildSignature(localRules.value)

function emitRules(nextRules: QueryBuilderRule[]) {
  lastCommittedSignature = buildSignature(nextRules)
  const nextFilters = applyQueryBuilderRules(
    props.workingFilters,
    props.filter.constraints,
    nextRules,
  )
  emit('update:filters', nextFilters)
}

const commitDebouncer = useDebouncer(emitRules, { wait: 200 })
onScopeDispose(() => commitDebouncer.cancel())

watch(
  () => props.workingFilters,
  (nextFilters) => {
    const external = extractQueryBuilderRules(nextFilters, props.filter.constraints)
    const externalSig = buildSignature(external)
    if (
      externalSig !== lastCommittedSignature &&
      externalSig !== buildSignature(localRules.value)
    ) {
      commitDebouncer.cancel()
      localRules.value = external
      lastCommittedSignature = externalSig
    }
  },
)

function commitRules(nextRules: QueryBuilderRule[]) {
  commitDebouncer.cancel()
  localRules.value = nextRules
  emitRules(nextRules)
}

function getConstraint(field: string): QueryBuilderConstraint | undefined {
  return constraintMap.value.get(field)
}

function getDefaultOperator(type: QueryBuilderConstraint['type']): string {
  return getOperatorsForConstraint(type)[0]?.op ?? '='
}

function addRule() {
  const firstConstraint = props.filter.constraints[0]
  if (!firstConstraint) return
  ruleSeq += 1
  const defaultVal = firstConstraint.type === 'boolean' ? 'true' : ''
  const nextRule: QueryBuilderRule = {
    id: `qb-local-${ruleSeq}`,
    field: firstConstraint.field,
    operator: getDefaultOperator(firstConstraint.type),
    value: defaultVal,
  }
  const nextRules = [...localRules.value, nextRule]
  if (defaultVal) {
    commitRules(nextRules)
  } else {
    localRules.value = nextRules
  }
}

function updateRuleField(index: number, nextField: string) {
  const constraint = getConstraint(nextField)
  const existing = localRules.value[index]
  if (!constraint || !existing) return
  const nextRules = [...localRules.value]
  nextRules[index] = {
    id: existing.id,
    field: nextField,
    operator: getDefaultOperator(constraint.type),
    value: constraint.type === 'boolean' ? 'true' : '',
  }
  commitRules(nextRules)
}

function updateRuleOperator(index: number, nextOp: string) {
  const existing = localRules.value[index]
  if (!existing) return
  const nextRules = [...localRules.value]
  const isUnary = nextOp === 'isNull:true' || nextOp === 'isNull:false'
  nextRules[index] = {
    id: existing.id,
    field: existing.field,
    operator: nextOp,
    value: isUnary ? '' : existing.value,
  }
  commitRules(nextRules)
}

function updateRuleValue(index: number, nextValue: string, immediate = false) {
  const existing = localRules.value[index]
  if (!existing) return
  const nextRules = [...localRules.value]
  nextRules[index] = {
    id: existing.id,
    field: existing.field,
    operator: existing.operator,
    value: nextValue,
  }
  if (immediate) {
    commitRules(nextRules)
    return
  }
  localRules.value = nextRules
  commitDebouncer.maybeExecute(nextRules)
}

function removeRule(index: number) {
  const nextRules = localRules.value.filter((_, idx) => idx !== index)
  commitRules(nextRules)
}

function isUnaryOperator(op: string): boolean {
  return op === 'isNull:true' || op === 'isNull:false'
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-muted-foreground">{{ filterLabel }}</span>
      <Button
        type="button"
        variant="outline"
        size="xs"
        :disabled="filter.constraints.length === 0"
        @click="addRule"
      >
        <Plus data-icon="inline-start" />
        {{ t('table.queryBuilder.addRule') }}
      </Button>
    </div>

    <div
      v-if="localRules.length === 0"
      class="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground"
    >
      {{ t('table.queryBuilder.emptyHint') }}
    </div>

    <div v-else class="flex flex-col gap-2">
      <div
        v-for="(rule, index) in localRules"
        :key="rule.id"
        class="flex flex-wrap items-center gap-1.5 rounded-md border bg-muted/20 p-1.5"
      >
        <Select
          :model-value="rule.field"
          @update:model-value="(val) => typeof val === 'string' && updateRuleField(index, val)"
        >
          <SelectTrigger class="h-8 w-32 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem v-for="c in filter.constraints" :key="c.field" :value="c.field">
                {{ resolveLabel(c.label) }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>

        <Select
          :model-value="rule.operator"
          @update:model-value="(val) => typeof val === 'string' && updateRuleOperator(index, val)"
        >
          <SelectTrigger class="h-8 w-28 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem
                v-for="op in getOperatorsForConstraint(getConstraint(rule.field)?.type ?? 'text')"
                :key="op.op"
                :value="op.op"
              >
                {{ t(op.labelKey) }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>

        <template v-if="!isUnaryOperator(rule.operator)">
          <Select
            v-if="getConstraint(rule.field)?.type === 'select'"
            :model-value="rule.value"
            @update:model-value="
              (val) => typeof val === 'string' && updateRuleValue(index, val, true)
            "
          >
            <SelectTrigger class="h-8 min-w-28 flex-1 text-xs">
              <SelectValue :placeholder="t('table.queryBuilder.valuePlaceholder')" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem
                  v-for="opt in getConstraint(rule.field)?.options ?? []"
                  :key="opt.value"
                  :value="opt.value"
                >
                  {{ resolveLabel(opt.label) }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            v-else-if="getConstraint(rule.field)?.type === 'boolean'"
            :model-value="rule.value"
            @update:model-value="
              (val) => typeof val === 'string' && updateRuleValue(index, val, true)
            "
          >
            <SelectTrigger class="h-8 min-w-24 flex-1 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="true">{{ t('table.ternary.yes') }}</SelectItem>
                <SelectItem value="false">{{ t('table.ternary.no') }}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Input
            v-else
            :type="
              getConstraint(rule.field)?.type === 'number'
                ? 'number'
                : getConstraint(rule.field)?.type === 'date'
                  ? 'date'
                  : 'text'
            "
            :model-value="rule.value"
            :placeholder="t('table.queryBuilder.valuePlaceholder')"
            class="h-8 min-w-24 flex-1 text-xs"
            @update:model-value="(val) => updateRuleValue(index, String(val))"
          />
        </template>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          :aria-label="t('table.queryBuilder.removeRule')"
          @click="removeRule(index)"
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  </div>
</template>
