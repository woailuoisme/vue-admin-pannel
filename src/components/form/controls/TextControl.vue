<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Check, Copy, Eye, EyeOff, X } from '@lucide/vue'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { m } from '@/paraglide/messages'

defineOptions({ inheritAttrs: false })

const {
  id = undefined,
  type = 'text',
  placeholder = undefined,
  prefix = undefined,
  suffix = undefined,
  autocomplete = undefined,
  maxLength = undefined,
  uppercase = false,
  revealable = false,
  copyable = false,
  clearable = false,
  datalist = undefined,
  disabled = false,
  invalid = false,
} = defineProps<{
  id?: string
  type?: 'text' | 'email' | 'password' | 'url' | 'number' | 'tel'
  placeholder?: string
  prefix?: string
  suffix?: string
  autocomplete?: string
  maxLength?: number
  uppercase?: boolean
  revealable?: boolean
  copyable?: boolean
  clearable?: boolean
  datalist?: readonly string[]
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const slots = defineSlots<{
  'prefix-action'?: () => unknown
  'suffix-action'?: () => unknown
}>()

const revealed = shallowRef(false)
const { copyText, copied } = useCopyWithToast()

const stringValue = computed(() => (modelValue.value == null ? '' : String(modelValue.value)))
const datalistId = computed(() => (datalist?.length && id ? `${id}-datalist` : undefined))

const inputType = computed(() => {
  if (type === 'password' && revealable) {
    return revealed.value ? 'text' : 'password'
  }
  return type
})

const showPasswordToggle = computed(() => type === 'password' && revealable)
const showClearBtn = computed(() => clearable && !disabled && stringValue.value.length > 0)
const showCopyBtn = computed(() => copyable && stringValue.value.length > 0)

const hasPrefix = computed(() => Boolean(prefix || slots['prefix-action']))
const hasSuffix = computed(
  () =>
    Boolean(suffix || slots['suffix-action']) || showPasswordToggle.value || showClearBtn.value || showCopyBtn.value,
)
const hasAddons = computed(() => hasPrefix.value || hasSuffix.value)

function handleUpdate(val: string | number) {
  const str = String(val)
  modelValue.value = uppercase ? str.toUpperCase() : str
}

function handleClear() {
  modelValue.value = ''
  emit('blur')
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <InputGroup v-if="hasAddons">
      <InputGroupAddon v-if="hasPrefix" align="inline-start">
        <slot name="prefix-action" />
        <InputGroupText v-if="prefix">{{ prefix }}</InputGroupText>
      </InputGroupAddon>

      <InputGroupInput
        v-bind="$attrs"
        :id="id"
        :type="inputType"
        :list="datalistId"
        :maxlength="maxLength"
        :autocomplete="autocomplete"
        :placeholder="placeholder"
        :disabled="disabled"
        :aria-invalid="invalid ? true : undefined"
        :model-value="stringValue"
        @blur="emit('blur')"
        @update:model-value="handleUpdate"
      />

      <InputGroupAddon v-if="hasSuffix" align="inline-end">
        <InputGroupButton v-if="showClearBtn" size="icon-xs" :aria-label="m.actions_clear()" @click="handleClear">
          <X />
        </InputGroupButton>
        <InputGroupButton
          v-if="showPasswordToggle"
          size="icon-xs"
          :aria-label="revealed ? m.form_hide_password() : m.form_show_password()"
          @click="revealed = !revealed"
        >
          <EyeOff v-if="revealed" />
          <Eye v-else />
        </InputGroupButton>
        <InputGroupButton
          v-if="showCopyBtn"
          size="icon-xs"
          :aria-label="m.table_copyable_copy_tooltip()"
          @click="copyText(stringValue)"
        >
          <Check v-if="copied" />
          <Copy v-else />
        </InputGroupButton>
        <slot name="suffix-action" />
        <InputGroupText v-if="suffix">{{ suffix }}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>

    <Input
      v-else
      v-bind="$attrs"
      :id="id"
      :type="inputType"
      :list="datalistId"
      :maxlength="maxLength"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      :model-value="stringValue"
      @blur="emit('blur')"
      @update:model-value="handleUpdate"
    />

    <datalist v-if="datalistId && datalist" :id="datalistId">
      <option v-for="item in datalist" :key="item" :value="item" />
    </datalist>
  </div>
</template>
