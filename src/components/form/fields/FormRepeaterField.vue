<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Trash2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import FormFieldShell from '../FormFieldShell.vue'
import { resolveGridColumnsClass, resolveLabel } from '../factories'
import type { FormValues, RepeaterFieldConfig } from '../types'
import { useFormSchemaContext } from '../useFormSchema'
import FieldControlSwitch from './FieldControlSwitch.vue'
import { moveArrayItem, useKeyedCollapsibleItems } from './useKeyedCollapsibleItems'

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: RepeaterFieldConfig
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: FormValues[]]
  blur: []
}>()

const { t } = useI18n()
const formCtx = useFormSchemaContext()
const {
  getKey: getItemKey,
  bindReplacementKey,
  clearKey,
  toggleCollapse,
  isCollapsed,
} = useKeyedCollapsibleItems<FormValues>({
  keyPrefix: 'repeater',
  isCollapsible: () => Boolean(props.config.collapsible),
  defaultCollapsed: () => Boolean(props.config.collapsed),
})

const items = computed<FormValues[]>(() =>
  Array.isArray(props.modelValue) ? (props.modelValue as FormValues[]) : [],
)

const minItems = computed(() => props.config.minItems ?? 0)
const canAdd = computed(
  () =>
    !props.disabled &&
    (props.config.maxItems === undefined || items.value.length < props.config.maxItems),
)
const gridClass = computed(() => resolveGridColumnsClass(props.config.columns ?? 2))

function addItem() {
  if (!canAdd.value) return
  const next = [...items.value, props.config.defaultItem()]
  emit('update:modelValue', next)
  emit('blur')
}

function removeItem(index: number) {
  if (props.disabled || items.value.length <= minItems.value) return
  clearKey(items.value[index])
  emit(
    'update:modelValue',
    items.value.filter((_, idx) => idx !== index),
  )
  emit('blur')
}

function cloneItem(index: number) {
  if (!canAdd.value) return
  const target = items.value[index]
  if (!target) return
  const next = [...items.value]
  next.splice(index + 1, 0, { ...target })
  emit('update:modelValue', next)
  emit('blur')
}

function moveItem(index: number, delta: -1 | 1) {
  if (props.disabled) return
  const next = moveArrayItem(items.value, index, delta)
  if (!next) return
  emit('update:modelValue', next)
  emit('blur')
}

function updateItemField(index: number, fieldName: string, nextVal: unknown) {
  const next = [...items.value]
  const current = next[index] ?? {}
  next[index] = bindReplacementKey(current, { ...current, [fieldName]: nextVal })
  formCtx.clearServerError(`${props.config.name}.${index}.${fieldName}`)
  emit('update:modelValue', next)
}

function resolveItemTitle(index: number, item: FormValues): string {
  if (typeof props.config.itemLabel === 'function') {
    return props.config.itemLabel(index, item)
  }
  if (props.config.itemLabel) {
    return `${props.config.itemLabel} #${index + 1}`
  }
  return `#${index + 1}`
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div
      v-for="(item, index) in items"
      :key="getItemKey(item)"
      class="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3"
    >
      <div class="flex items-center justify-between gap-2">
        <button
          v-if="config.collapsible"
          type="button"
          class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          @click="toggleCollapse(item)"
        >
          <ChevronDown
            :class="cn('size-3.5 transition-transform', isCollapsed(item) && '-rotate-90')"
          />
          <span>{{ resolveItemTitle(index, item) }}</span>
        </button>
        <span v-else class="text-xs font-medium text-muted-foreground">
          {{ resolveItemTitle(index, item) }}
        </span>

        <div class="flex items-center gap-1">
          <template v-if="config.reorderable">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :disabled="disabled || index === 0"
              :aria-label="t('table.moveUp')"
              @click="moveItem(index, -1)"
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              :disabled="disabled || index === items.length - 1"
              :aria-label="t('table.moveDown')"
              @click="moveItem(index, 1)"
            >
              <ArrowDown />
            </Button>
          </template>

          <Button
            v-if="config.cloneable"
            type="button"
            variant="ghost"
            size="icon-xs"
            :disabled="!canAdd"
            :aria-label="t('form.cloneItem')"
            @click="cloneItem(index)"
          >
            <Copy />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            :disabled="disabled || items.length <= minItems"
            :aria-label="t('actions.delete')"
            @click="removeItem(index)"
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <div v-if="!isCollapsed(item)" :class="cn('grid gap-3', gridClass)">
        <FormFieldShell
          v-for="subField in config.fields"
          :key="subField.name"
          :id="`${id}-${index}-${subField.name}`"
          :name="`${config.name}.${index}.${subField.name}`"
          :label="resolveLabel(subField.kind === 'hidden' ? undefined : subField.label)"
          :description="resolveLabel(subField.kind === 'hidden' ? undefined : subField.description)"
          :hint="resolveLabel(subField.kind === 'hidden' ? undefined : subField.hint)"
          :required="subField.kind === 'hidden' ? false : subField.required"
          :disabled="disabled"
          :errors="formCtx.getFieldErrors(`${config.name}.${index}.${subField.name}`, [])"
        >
          <template #default="{ id: subId, invalid: subInvalid }">
            <FieldControlSwitch
              :id="subId"
              :model-value="item[subField.name]"
              :values="item"
              :config="subField"
              :disabled="disabled"
              :invalid="subInvalid"
              @update:model-value="(val) => updateItemField(index, subField.name, val)"
              @blur="emit('blur')"
            />
          </template>
        </FormFieldShell>
      </div>
    </div>

    <div>
      <Button type="button" variant="outline" size="sm" :disabled="!canAdd" @click="addItem">
        <Plus data-icon="inline-start" />
        {{ resolveLabel(config.addLabel) || t('form.addItem') }}
      </Button>
    </div>
  </div>
</template>
