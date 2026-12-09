<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { CalendarDate, parseDate, type DateValue } from '@internationalized/date'
import { CalendarDays, Clock, X } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RangeCalendar } from '@/components/ui/range-calendar'
import { cn } from 'cn'
import { resolveLabel } from '@/lib/reactive'
import type { DatePickerPreset, DateRangeValue } from '../types'
import { m } from '@/paraglide/messages'

defineOptions({ inheritAttrs: false })

const {
  id = undefined,
  mode = 'date',
  placeholder = undefined,
  presets = undefined,
  clearable = true,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  mode?: 'date' | 'datetime' | 'time' | 'range'
  placeholder?: string
  presets?: readonly DatePickerPreset[]
  clearable?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const open = shallowRef(false)
const timePart = shallowRef('00:00')

function safeParseDateValue(raw: unknown): DateValue | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined
  const datePart = raw.slice(0, 10)
  try {
    return parseDate(datePart)
  } catch {
    return undefined
  }
}

watch(
  () => modelValue.value,
  (val) => {
    if (mode === 'datetime' && typeof val === 'string' && val.includes('T')) {
      timePart.value = val.slice(11, 16) || '00:00'
    } else if (mode === 'time' && typeof val === 'string') {
      timePart.value = val.slice(0, 5) || '00:00'
    }
  },
  { immediate: true },
)

const calendarModel = computed<DateValue | undefined>(() =>
  mode === 'date' || mode === 'datetime' ? safeParseDateValue(modelValue.value) : undefined,
)

const rangeModel = computed<{ start?: DateValue; end?: DateValue }>(() => {
  if (mode !== 'range' || !modelValue.value || typeof modelValue.value !== 'object') return {}
  const val = modelValue.value as Partial<DateRangeValue>
  return {
    start: safeParseDateValue(val.start),
    end: safeParseDateValue(val.end),
  }
})

const displayLabel = computed(() => {
  const val = modelValue.value
  if (mode === 'range') {
    if (val && typeof val === 'object') {
      const range = val as Partial<DateRangeValue>
      if (range.start && range.end) return `${range.start} ~ ${range.end}`
      if (range.start) return `${range.start} ~ ...`
    }
    return placeholder ?? m.form_date_placeholder()
  }
  if (typeof val === 'string' && val.trim()) {
    if (mode === 'datetime') return val.replace('T', ' ').slice(0, 16)
    return val
  }
  return placeholder ?? m.form_date_placeholder()
})

const hasValue = computed(() => {
  const val = modelValue.value
  if (mode === 'range') {
    const r = val as Partial<DateRangeValue> | undefined
    return Boolean(r?.start || r?.end)
  }
  return typeof val === 'string' && val.trim().length > 0
})

function onSingleSelect(next: DateValue | undefined) {
  if (!next) return
  const isoDate = next.toString()
  if (mode === 'datetime') {
    modelValue.value = `${isoDate}T${timePart.value}:00`
  } else {
    modelValue.value = isoDate
    open.value = false
  }
  emit('blur')
}

function onTimeChange(nextTime: string | number) {
  const normalized = String(nextTime || '00:00')
  timePart.value = normalized
  if (mode === 'time') {
    modelValue.value = normalized
    emit('blur')
    return
  }
  const baseDate = calendarModel.value?.toString() ?? new CalendarDate(2025, 1, 1).toString()
  modelValue.value = `${baseDate}T${normalized}:00`
  emit('blur')
}

function onRangeSelect(next: { start?: DateValue; end?: DateValue } | undefined) {
  if (!next) return
  const start = next.start?.toString() ?? ''
  const end = next.end?.toString() ?? ''
  modelValue.value = { start, end }
  if (start && end) {
    open.value = false
    emit('blur')
  }
}

function applyPreset(preset: DatePickerPreset) {
  modelValue.value = preset.value()
  open.value = false
  emit('blur')
}

function clearValue() {
  if (disabled) return
  modelValue.value = mode === 'range' ? { start: '', end: '' } : ''
  emit('blur')
}
</script>

<template>
  <Input
    v-if="mode === 'time'"
    v-bind="$attrs"
    :id="id"
    type="time"
    :disabled="disabled"
    :aria-invalid="invalid ? true : undefined"
    :model-value="timePart"
    @update:model-value="onTimeChange"
    @blur="emit('blur')"
  />

  <Popover v-else v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        v-bind="$attrs"
        :id="id"
        type="button"
        variant="outline"
        :disabled="disabled"
        :aria-invalid="invalid ? true : undefined"
        :class="cn('h-8 w-full justify-between px-2.5 font-normal', !hasValue && 'text-muted-foreground')"
      >
        <span class="flex min-w-0 items-center gap-2 truncate">
          <CalendarDays data-icon="inline-start" class="shrink-0 text-muted-foreground" />
          <span class="truncate">{{ displayLabel }}</span>
        </span>
        <X
          v-if="clearable && !disabled && hasValue"
          data-icon="inline-end"
          class="shrink-0 text-muted-foreground hover:text-foreground"
          @click.stop="clearValue"
        />
      </Button>
    </PopoverTrigger>

    <PopoverContent class="w-auto p-0" align="start">
      <div class="flex flex-col sm:flex-row">
        <div v-if="presets?.length" class="flex flex-col gap-1 border-b p-2 sm:border-r sm:border-b-0">
          <Button
            v-for="(preset, idx) in presets"
            :key="idx"
            type="button"
            variant="ghost"
            size="sm"
            class="justify-start text-xs"
            @click="applyPreset(preset)"
          >
            {{ resolveLabel(preset.label) }}
          </Button>
        </div>

        <div class="flex flex-col">
          <RangeCalendar
            v-if="mode === 'range'"
            :model-value="rangeModel as never"
            @update:model-value="onRangeSelect as never"
          />
          <Calendar v-else :model-value="calendarModel" @update:model-value="onSingleSelect" />

          <div v-if="mode === 'datetime'" class="flex items-center justify-between gap-2 border-t px-3 py-2">
            <Clock class="size-3.5 text-muted-foreground" />
            <Input type="time" :model-value="timePart" class="h-7 w-28 text-xs" @update:model-value="onTimeChange" />
          </div>
        </div>
      </div>
    </PopoverContent>
  </Popover>
</template>
