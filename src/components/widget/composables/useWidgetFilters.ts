import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { cloneDeep } from 'es-toolkit/object'
import { isEqual } from 'es-toolkit/predicate'
import type { WidgetFilterField, WidgetFilterValues } from '../types'

function buildDefaultFilterValues(fields: readonly WidgetFilterField[]): WidgetFilterValues {
  const result: WidgetFilterValues = {}
  for (const field of fields) {
    if (field.defaultValue !== undefined) {
      result[field.key] = cloneDeep(field.defaultValue)
    } else if (field.kind === 'switch' || field.kind === 'checkbox') {
      result[field.key] = false
    } else {
      result[field.key] = ''
    }
  }
  return result
}

function normalizeFilterValues(
  fields: readonly WidgetFilterField[],
  defaults: WidgetFilterValues,
  external: WidgetFilterValues | undefined,
): WidgetFilterValues {
  const result: WidgetFilterValues = cloneDeep(defaults)
  if (!external || typeof external !== 'object') {
    return result
  }

  const fieldMap = new Map(fields.map((field) => [field.key, field] as const))
  for (const [key, rawVal] of Object.entries(external)) {
    if (rawVal === undefined) continue
    const field = fieldMap.get(key)
    if (!field) {
      result[key] = cloneDeep(rawVal)
      continue
    }
    if (rawVal === null) continue
    if (field.kind === 'switch' || field.kind === 'checkbox') {
      result[key] = typeof rawVal === 'boolean' ? rawVal : Boolean(rawVal)
      continue
    }
    const strVal = String(rawVal)
    if (field.options?.length && strVal !== '' && !field.options.some((opt) => opt.value === strVal)) {
      continue
    }
    result[key] = strVal
  }
  return result
}

function isNonDefaultValue(val: unknown, fallback: unknown): boolean {
  if (val === undefined || val === null || val === '') return false
  if (typeof val === 'boolean') return val !== Boolean(fallback)
  return !isEqual(val, fallback)
}

export interface UseWidgetFiltersOptions {
  fields: MaybeRefOrGetter<readonly WidgetFilterField[] | undefined>
  modelValue: MaybeRefOrGetter<WidgetFilterValues | undefined>
  deferred?: MaybeRefOrGetter<boolean | undefined>
  onApply: (next: WidgetFilterValues) => void
}

export function useWidgetFilters(options: UseWidgetFiltersOptions) {
  const resolvedFields = computed(() => toValue(options.fields) ?? [])
  const defaults = computed(() => buildDefaultFilterValues(resolvedFields.value))
  const normalizedExternal = computed(() =>
    normalizeFilterValues(resolvedFields.value, defaults.value, toValue(options.modelValue)),
  )
  const draft = shallowRef<WidgetFilterValues>(cloneDeep(normalizedExternal.value))

  watch(
    [resolvedFields, () => toValue(options.modelValue)],
    ([fields, external]) => {
      const next = normalizeFilterValues(fields, defaults.value, external)
      if (!isEqual(draft.value, next)) {
        draft.value = next
      }
    },
    { deep: true },
  )

  const activeFilterCount = computed(() => {
    const applied = normalizedExternal.value
    const def = defaults.value
    let count = 0
    for (const field of resolvedFields.value) {
      if (isNonDefaultValue(applied[field.key], def[field.key])) {
        count += 1
      }
    }
    return count
  })

  const isDirty = computed(() => !isEqual(draft.value, normalizedExternal.value))

  function setFieldValue(key: string, value: unknown) {
    draft.value = { ...draft.value, [key]: cloneDeep(value) }
    if (!toValue(options.deferred)) {
      options.onApply(cloneDeep(draft.value))
    }
  }

  function applyDraft() {
    options.onApply(cloneDeep(draft.value))
  }

  function resetAll() {
    const next = cloneDeep(defaults.value)
    draft.value = next
    options.onApply(cloneDeep(next))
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
