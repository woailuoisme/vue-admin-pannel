<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Check, Palette, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import type { ColorPickerFieldConfig } from '../types'

const DEFAULT_SWATCHES = ['#0f172a', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6']

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: ColorPickerFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const open = shallowRef(false)

const stringValue = computed(() => (typeof modelValue.value === 'string' ? modelValue.value : ''))
const swatches = computed(() => config.swatches ?? DEFAULT_SWATCHES)
const nativePickerValue = computed(() => (/^#[0-9a-fA-F]{6}$/.test(stringValue.value) ? stringValue.value : '#3b82f6'))

function selectColor(color: string, commitBlur = false) {
  modelValue.value = color
  if (commitBlur) {
    emit('blur')
  }
}

function swatchCheckColor(hex: string): string {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return '#ffffff'
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.62 ? '#09090b' : '#fafafa'
}
</script>

<template>
  <div class="flex items-center gap-2">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <Button type="button" variant="outline" size="icon" :disabled="disabled" :aria-label="t('form.pickColor')">
          <span
            v-if="stringValue"
            class="size-4 rounded-sm border border-border/60"
            :style="{ backgroundColor: stringValue }"
          />
          <Palette v-else />
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-56 p-3" align="start">
        <div class="flex flex-col gap-3">
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="color in swatches"
              :key="color"
              type="button"
              :disabled="disabled"
              :aria-label="color"
              class="flex size-8 items-center justify-center rounded-md border transition-transform hover:scale-105"
              :style="{ backgroundColor: color }"
              @click="selectColor(color, true)"
            >
              <Check
                v-if="stringValue.toLowerCase() === color.toLowerCase()"
                class="size-4 drop-shadow"
                :style="{ color: swatchCheckColor(color) }"
              />
            </button>
          </div>
          <Separator />
          <label class="flex cursor-pointer items-center justify-between gap-2 text-xs">
            <span class="text-muted-foreground">{{ t('form.customColor') }}</span>
            <input
              type="color"
              :value="nativePickerValue"
              :disabled="disabled"
              class="h-7 w-12 cursor-pointer rounded border bg-transparent p-0.5"
              @input="(e) => selectColor((e.target as HTMLInputElement).value, true)"
            />
          </label>
        </div>
      </PopoverContent>
    </Popover>

    <Input
      :id="id"
      :model-value="stringValue"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      placeholder="#3b82f6"
      class="font-mono"
      @update:model-value="(val) => selectColor(String(val))"
      @blur="emit('blur')"
    />

    <Button
      v-if="config.clearable && stringValue && !disabled"
      type="button"
      variant="ghost"
      size="icon-xs"
      :aria-label="t('actions.clear')"
      @click="selectColor('', true)"
    >
      <X />
    </Button>
  </div>
</template>
