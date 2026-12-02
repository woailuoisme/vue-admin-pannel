import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { WidgetFilterField, WidgetFilterValues } from '../types'

function buildDefaultFilterValues(fields: readonly WidgetFilterField[]): WidgetFilterValues {
  const result: WidgetFilterValues = {}
  for (const field of fields) {
    if (field.defaultValue !== undefined) {
      result[field.key] = field.defaultValue
    } else if (field.kind === 'switch' || field.kind === 'checkbox') {
      result[field.key] = false
    } else {
      result[field.key] = ''
    }
  }
  return result
}

function isNonDefaultValue(val: unknown, fallback: unknown): boolean {
  if (val === undefined || val === null || val === '') return false
  if (typeof val === 'boolean') return val !== Boolean(fallback)
  return val !== fallback
}

export interface UseWidgetFiltersOptions {
  fields: MaybeRefOrGetter<readonly WidgetFilterField[] | undefined>
  modelValue: MaybeRefOrGetter<WidgetFilterValues | undefined>
  deferred?: MaybeRefOrGetter<boolean | undefined>
  onApply: (next: WidgetFilterValues) => void
}

export function useWidgetFilters(options: UseWidgetFiltersOptions) {
  const defaults = computed(() => buildDefaultFilterValues(toValue(options.fields) ?? []))
  const draft = shallowRef<WidgetFilterValues>({
    ...defaults.value,
    ...toValue(options.modelValue),
  })

  watch([() => toValue(options.fields), () => toValue(options.modelValue)], ([_fields, external]) => {
    draft.value = {
      ...defaults.value,
      ...external,
    }
  })

  const activeFilterCount = computed(() => {
    const applied = toValue(options.modelValue) ?? {}
    const def = defaults.value
    const fields = toValue(options.fields) ?? []
    let count = 0
    for (const field of fields) {
      if (isNonDefaultValue(applied[field.key], def[field.key])) {
        count += 1
      }
    }
    return count
  })

  const isDirty = computed(() => {
    const applied = { ...defaults.value, ...toValue(options.modelValue) }
    const keys = new Set([...Object.keys(applied), ...Object.keys(draft.value)])
    for (const key of keys) {
      if (draft.value[key] !== applied[key]) return true
    }
    return false
  })

  function setFieldValue(key: string, value: unknown) {
    draft.value = { ...draft.value, [key]: value }
    if (!toValue(options.deferred)) {
      options.onApply({ ...draft.value })
    }
  }

  function applyDraft() {
    options.onApply({ ...draft.value })
  }

  function resetAll() {
    const next = { ...defaults.value }
    draft.value = next
    options.onApply(next)
  }

  return {
    draft,
    activeFilterCount,
    isDirty,
    setFieldValue,
    applyDraft,
    resetAll,
  }
}
