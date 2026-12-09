<script setup lang="ts">
import { computed } from 'vue'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'

const {
  id = undefined,
  length = 6,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  length?: number
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const otpValue = computed(() => (modelValue.value == null ? '' : String(modelValue.value)))

function onUpdate(next: string) {
  modelValue.value = next
}
</script>

<template>
  <InputOTP
    :id="id"
    :maxlength="length"
    :disabled="disabled"
    :aria-invalid="invalid ? true : undefined"
    :model-value="otpValue"
    @update:model-value="onUpdate"
    @complete="emit('blur')"
  >
    <InputOTPGroup>
      <InputOTPSlot v-for="(_, index) in length" :key="index" :index="index" />
    </InputOTPGroup>
  </InputOTP>
</template>
