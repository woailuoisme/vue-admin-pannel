<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Check, Copy, Eye, EyeOff, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { resolveLabel, resolveReactiveOpt } from '../factories'
import type { FieldInlineAction, FormValues, TextInputFieldConfig } from '../types'
import { tryUseFormSchemaContext } from '../useFormSchema'

const props = defineProps<{
  id: string
  modelValue: unknown
  values: FormValues
  config: TextInputFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
}>()

const { t } = useI18n()
const formCtx = tryUseFormSchemaContext()
const revealed = shallowRef(false)
const { copy, copied } = useClipboard({ copiedDuring: 1500, legacy: true })

const stringValue = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))
const placeholderText = computed(() => resolveLabel(props.config.placeholder))
const datalistId = computed(() =>
  props.config.datalist?.length ? `${props.id}-datalist` : undefined,
)

const inputType = computed(() => {
  if (props.config.type === 'password' && props.config.revealable) {
    return revealed.value ? 'text' : 'password'
  }
  return props.config.type ?? 'text'
})

const showPasswordToggle = computed(
  () => props.config.type === 'password' && Boolean(props.config.revealable),
)
const showClearBtn = computed(
  () => Boolean(props.config.clearable) && !props.disabled && stringValue.value.length > 0,
)
const showCopyBtn = computed(() => Boolean(props.config.copyable) && stringValue.value.length > 0)

const hasPrefix = computed(() => Boolean(props.config.prefix || props.config.prefixAction))
const hasSuffix = computed(
  () =>
    Boolean(props.config.suffix || props.config.suffixAction) ||
    showPasswordToggle.value ||
    showClearBtn.value ||
    showCopyBtn.value,
)
const hasAddons = computed(() => hasPrefix.value || hasSuffix.value)

function handleUpdate(val: string | number) {
  const str = String(val)
  emit('update:modelValue', props.config.uppercase ? str.toUpperCase() : str)
}

async function handleInlineAction(action: FieldInlineAction<FormValues>) {
  if (props.disabled) return
  if (action.disabled && resolveReactiveOpt(action.disabled, props.values)) return
  await action.onClick({
    value: props.modelValue,
    setValue: (next) => {
      const str = next == null ? '' : String(next)
      emit('update:modelValue', props.config.uppercase ? str.toUpperCase() : str)
    },
    values: props.values,
    setFieldValue: (name, next) => {
      formCtx?.setFieldValue(name, next)
    },
  })
}

async function handleCopy() {
  if (!stringValue.value) return
  try {
    await copy(stringValue.value)
    notify.success(t('table.copyable.copied'))
  } catch {
    notify.error(t('table.copyable.failed'))
  }
}

function handleClear() {
  emit('update:modelValue', '')
  emit('blur')
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <InputGroup v-if="hasAddons">
      <InputGroupAddon v-if="hasPrefix" align="inline-start">
        <InputGroupButton
          v-if="config.prefixAction"
          :disabled="
            disabled ||
            Boolean(
              config.prefixAction.disabled &&
              resolveReactiveOpt(config.prefixAction.disabled, values),
            )
          "
          :aria-label="resolveLabel(config.prefixAction.tooltip || config.prefixAction.label)"
          @click="handleInlineAction(config.prefixAction)"
        >
          <component :is="config.prefixAction.icon" v-if="config.prefixAction.icon" />
          <span v-if="config.prefixAction.label">{{
            resolveLabel(config.prefixAction.label)
          }}</span>
        </InputGroupButton>
        <InputGroupText v-else-if="typeof config.prefix === 'string'">{{
          config.prefix
        }}</InputGroupText>
        <component :is="config.prefix" v-else-if="config.prefix" />
      </InputGroupAddon>

      <InputGroupInput
        :id="id"
        :type="inputType"
        :list="datalistId"
        :maxlength="config.maxLength"
        :autocomplete="config.autocomplete"
        :placeholder="placeholderText"
        :disabled="disabled"
        :aria-invalid="invalid ? true : undefined"
        :model-value="stringValue"
        @blur="emit('blur')"
        @update:model-value="handleUpdate"
      />

      <InputGroupAddon v-if="hasSuffix" align="inline-end">
        <InputGroupButton v-if="showClearBtn" :aria-label="t('actions.clear')" @click="handleClear">
          <X />
        </InputGroupButton>
        <InputGroupButton
          v-if="showPasswordToggle"
          :aria-label="revealed ? t('form.hidePassword') : t('form.showPassword')"
          @click="revealed = !revealed"
        >
          <EyeOff v-if="revealed" />
          <Eye v-else />
        </InputGroupButton>
        <InputGroupButton
          v-if="showCopyBtn"
          :aria-label="t('table.copyable.copyTooltip')"
          @click="handleCopy"
        >
          <Check v-if="copied" />
          <Copy v-else />
        </InputGroupButton>
        <InputGroupButton
          v-if="config.suffixAction"
          :disabled="
            disabled ||
            Boolean(
              config.suffixAction.disabled &&
              resolveReactiveOpt(config.suffixAction.disabled, values),
            )
          "
          :aria-label="resolveLabel(config.suffixAction.tooltip || config.suffixAction.label)"
          @click="handleInlineAction(config.suffixAction)"
        >
          <component :is="config.suffixAction.icon" v-if="config.suffixAction.icon" />
          <span v-if="config.suffixAction.label">{{
            resolveLabel(config.suffixAction.label)
          }}</span>
        </InputGroupButton>
        <InputGroupText v-if="typeof config.suffix === 'string'">{{
          config.suffix
        }}</InputGroupText>
        <component :is="config.suffix" v-else-if="config.suffix" />
      </InputGroupAddon>
    </InputGroup>

    <Input
      v-else
      :id="id"
      :type="inputType"
      :list="datalistId"
      :maxlength="config.maxLength"
      :autocomplete="config.autocomplete"
      :placeholder="placeholderText"
      :disabled="disabled"
      :aria-invalid="invalid ? true : undefined"
      :model-value="stringValue"
      @blur="emit('blur')"
      @update:model-value="handleUpdate"
    />

    <datalist v-if="datalistId && config.datalist" :id="datalistId">
      <option v-for="item in config.datalist" :key="item" :value="item" />
    </datalist>

    <span v-if="config.maxLength" class="self-end text-[11px] text-muted-foreground tabular-nums">
      {{ stringValue.length }} / {{ config.maxLength }}
    </span>
  </div>
</template>
