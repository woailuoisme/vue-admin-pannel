<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { parseDate, type DateValue } from '@internationalized/date'
import type { RangeCalendarRootProps } from 'reka-ui'
import { format } from 'date-fns'
import { CalendarIcon, Clock, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { formatLocalDateInput, parseSafeDate } from '@/lib/date'
import { resolveLabel } from '@/lib/layout-grid'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RangeCalendar } from '@/components/ui/range-calendar'
import { cn } from 'cn'
import type { DatePickerFieldConfig, DatePickerPreset, DateRangeValue } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: DatePickerFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const open = shallowRef(false)

const mode = computed(() => config.mode ?? 'date')
const stringValue = computed(() => (typeof modelValue.value === 'string' ? modelValue.value : ''))
const placeholderText = computed(() => resolveLabel(config.placeholder) || t('form.datePlaceholder'))
const resolvedPresets = computed(() =>
  (config.presets ?? []).map((preset) => ({
    preset,
    label: resolveLabel(preset.label),
  })),
)

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/
const NAIVE_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/

function extractLocalDatePart(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (DATE_ONLY_RE.test(trimmed) || NAIVE_DATETIME_RE.test(trimmed)) {
    return trimmed.slice(0, 10)
  }
  const parsed = parseSafeDate(trimmed)
  return parsed ? formatLocalDateInput(parsed) : ''
}

function extractLocalTimePart(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return '00:00'
  if (/^\d{2}:\d{2}/.test(trimmed)) return trimmed.slice(0, 5)
  if (NAIVE_DATETIME_RE.test(trimmed)) return trimmed.slice(11, 16)
  const parsed = parseSafeDate(trimmed)
  return parsed ? format(parsed, 'HH:mm') : '00:00'
}

const rangeValue = computed<DateRangeValue | null>(() => {
  if (mode.value !== 'range' || !modelValue.value || typeof modelValue.value !== 'object') {
    return null
  }
  const obj = modelValue.value as Partial<DateRangeValue>
  if (!obj.start && !obj.end) return null
  return { start: String(obj.start ?? ''), end: String(obj.end ?? '') }
})

const calendarValue = computed<DateValue | undefined>(() => {
  if (!stringValue.value || mode.value === 'time' || mode.value === 'range') return undefined
  try {
    const datePart = extractLocalDatePart(stringValue.value)
    return datePart ? parseDate(datePart) : undefined
  } catch {
    return undefined
  }
})

const rangeCalendarValue = computed<RangeCalendarRootProps['modelValue']>(() => {
  if (!rangeValue.value) return undefined
  try {
    const startPart = rangeValue.value.start ? extractLocalDatePart(rangeValue.value.start) : ''
    const endPart = rangeValue.value.end ? extractLocalDatePart(rangeValue.value.end) : ''
    return {
      start: startPart ? parseDate(startPart) : undefined,
      end: endPart ? parseDate(endPart) : undefined,
    } as RangeCalendarRootProps['modelValue']
  } catch {
    return undefined
  }
})

const timePart = computed(() => {
  if (mode.value === 'time') return stringValue.value
  if (mode.value === 'datetime' && stringValue.value) {
    return extractLocalTimePart(stringValue.value)
  }
  return '00:00'
})

const displayText = computed(() => {
  if (mode.value === 'range') {
    if (!rangeValue.value) return ''
    return `${rangeValue.value.start} ~ ${rangeValue.value.end}`
  }
  if (mode.value === 'datetime' && stringValue.value) {
    const datePart = extractLocalDatePart(stringValue.value)
    const time = extractLocalTimePart(stringValue.value)
    return datePart ? `${datePart} ${time}` : stringValue.value
  }
  return stringValue.value
})

const hasValue = computed(() => Boolean(displayText.value))

function onSelectDate(next: DateValue | undefined) {
  if (!next) {
    modelValue.value = ''
  } else if (mode.value === 'datetime') {
    modelValue.value = `${next.toString()}T${timePart.value}`
  } else {
    modelValue.value = next.toString()
    open.value = false
  }
  emit('blur')
}

function onUpdateTime(val: string | number) {
  const nextTime = String(val || '00:00').slice(0, 5)
  if (mode.value === 'time') {
    modelValue.value = nextTime
  } else {
    const datePart = (stringValue.value ? extractLocalDatePart(stringValue.value) : '') || formatLocalDateInput()
    modelValue.value = `${datePart}T${nextTime}`
  }
  emit('blur')
}

function onSelectRange(next: { start?: DateValue; end?: DateValue } | undefined) {
  if (!next?.start && !next?.end) {
    modelValue.value = null
    emit('blur')
    return
  }
  const start = next.start ? next.start.toString() : ''
  const end = next.end ? next.end.toString() : ''
  modelValue.value = { start, end }
  if (start && end) {
    emit('blur')
    open.value = false
  }
}

function applyPreset(preset: DatePickerPreset) {
  modelValue.value = preset.value()
  emit('blur')
  open.value = false
}

function clearValue() {
  modelValue.value = mode.value === 'range' ? null : ''
  emit('blur')
}
</script>

<template>
  <Input
    v-if="mode === 'time'"
    :id="id"
    type="time"
    :disabled="disabled"
    :aria-invalid="invalid ? true : undefined"
    :model-value="timePart"
    @update:model-value="onUpdateTime"
    @blur="emit('blur')"
  />

  <div v-else class="flex items-center gap-1.5">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <Button
          :id="id"
          type="button"
          variant="outline"
          :disabled="disabled"
          :aria-invalid="invalid ? true : undefined"
          :class="cn('flex-1 justify-start font-normal', !hasValue && 'text-muted-foreground')"
        >
          <CalendarIcon data-icon="inline-start" />
          <span class="truncate">
            {{ displayText || placeholderText }}
          </span>
        </Button>
      </PopoverTrigger>

      <PopoverContent class="w-auto p-0" align="start">
        <div v-if="resolvedPresets.length" class="flex flex-wrap gap-1 border-b px-3 py-2">
          <Button
            v-for="(item, idx) in resolvedPresets"
            :key="idx"
            type="button"
            variant="ghost"
            size="xs"
            @click="applyPreset(item.preset)"
          >
            {{ item.label }}
          </Button>
        </div>

        <RangeCalendar v-if="mode === 'range'" :model-value="rangeCalendarValue" @update:model-value="onSelectRange" />

        <template v-else>
          <Calendar :model-value="calendarValue" @update:model-value="onSelectDate" />
          <div v-if="mode === 'datetime'" class="flex items-center gap-2 border-t px-3 py-2">
            <Clock class="size-3.5 text-muted-foreground" />
            <Input type="time" class="h-8 text-xs" :model-value="timePart" @update:model-value="onUpdateTime" />
          </div>
        </template>
      </PopoverContent>
    </Popover>

    <Button
      v-if="config.clearable && hasValue && !disabled"
      type="button"
      variant="ghost"
      size="icon-xs"
      :aria-label="t('actions.clear')"
      @click="clearValue"
    >
      <X />
    </Button>
  </div>
</template>
