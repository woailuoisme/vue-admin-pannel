<script setup lang="ts">
import { computed } from 'vue'
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp'
import type { OtpFieldConfig } from '../types'

const {
  id,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  config: OtpFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const slotCount = computed(() => Math.max(2, config.length ?? 6))
const separatorIdx = computed(() => config.separatorAfter)
const stringValue = computed(() => (modelValue.value == null ? '' : String(modelValue.value)))

function handleUpdate(val: string) {
  modelValue.value = val
}
</script>

<template>
  <InputOTP
    :id="id"
    :maxlength="slotCount"
    :model-value="stringValue"
    :disabled="disabled"
    :aria-invalid="invalid ? true : undefined"
    @update:model-value="handleUpdate"
    @complete="emit('blur')"
  >
    <template v-if="separatorIdx && separatorIdx > 0 && separatorIdx < slotCount">
      <InputOTPGroup>
        <InputOTPSlot v-for="idx in separatorIdx" :key="`first-${idx - 1}`" :index="idx - 1" />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot
          v-for="idx in slotCount - separatorIdx"
          :key="`second-${separatorIdx + idx - 1}`"
          :index="separatorIdx + idx - 1"
        />
      </InputOTPGroup>
    </template>
    <InputOTPGroup v-else>
      <InputOTPSlot v-for="idx in slotCount" :key="idx - 1" :index="idx - 1" />
    </InputOTPGroup>
  </InputOTP>
</template>
