<script setup lang="ts">
import { computed } from 'vue'
import { Check } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from 'cn'

const DEFAULT_SWATCHES = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#0f172a',
] as const

const {
  id = undefined,
  swatches = undefined,
  allowCustom = true,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  swatches?: readonly string[]
  allowCustom?: boolean
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const resolvedSwatches = computed(() => swatches ?? DEFAULT_SWATCHES)

const colorValue = computed(() =>
  typeof modelValue.value === 'string' && modelValue.value ? modelValue.value : '#3b82f6',
)

function pickColor(next: string) {
  if (disabled) return
  modelValue.value = next
  emit('blur')
}
</script>

<template>
  <div class="flex items-center gap-2">
    <Popover>
      <PopoverTrigger as-child>
        <Button
          :id="id"
          type="button"
          variant="outline"
          :disabled="disabled"
          :aria-invalid="invalid ? true : undefined"
          class="h-8 gap-2 px-2.5 font-mono text-xs"
        >
          <span class="size-4 shrink-0 rounded-sm border" :style="{ backgroundColor: colorValue }" />
          <span>{{ colorValue }}</span>
        </Button>
      </PopoverTrigger>

      <PopoverContent class="w-56 p-3" align="start">
        <div class="flex flex-col gap-3">
          <div class="grid grid-cols-5 gap-2">
            <button
              v-for="swatch in resolvedSwatches"
              :key="swatch"
              type="button"
              :disabled="disabled"
              :aria-label="swatch"
              :class="
                cn(
                  'flex size-8 items-center justify-center rounded-md border transition-transform hover:scale-105',
                  colorValue.toLowerCase() === swatch.toLowerCase() && 'ring-2 ring-ring ring-offset-1',
                )
              "
              :style="{ backgroundColor: swatch }"
              @click="pickColor(swatch)"
            >
              <span
                v-if="colorValue.toLowerCase() === swatch.toLowerCase()"
                class="flex size-4 items-center justify-center rounded-full bg-background/85 text-foreground shadow-xs"
              >
                <Check class="size-3" />
              </span>
            </button>
          </div>

          <div v-if="allowCustom" class="flex items-center gap-2 border-t pt-2.5">
            <input
              type="color"
              :value="colorValue.startsWith('#') ? colorValue : '#3b82f6'"
              :disabled="disabled"
              class="h-7 w-9 cursor-pointer rounded border bg-transparent p-0.5"
              @input="(e) => pickColor((e.target as HTMLInputElement).value)"
            />
            <Input
              :model-value="colorValue"
              :disabled="disabled"
              class="h-7 flex-1 font-mono text-xs"
              @update:model-value="(val) => pickColor(String(val))"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  </div>
</template>
