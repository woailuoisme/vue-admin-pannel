<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Check, Copy, Eye, EyeOff, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { SafeTooltip } from '@/components/feedback'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { resolveLabel, resolveReactiveOpt } from '@/lib/layout-grid'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import type { FieldInlineAction, FormValues, TextInputFieldConfig } from '../types'
import { tryUseFormSchemaContext } from '../useFormSchema'

const {
  id,
  values,
  config,
  disabled = false,
  invalid = false,
} = defineProps<{
  id: string
  values: FormValues
  config: TextInputFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const modelValue = defineModel<unknown>()

const emit = defineEmits<{
  blur: []
}>()

const { t } = useI18n()
const formCtx = tryUseFormSchemaContext()
const revealed = shallowRef(false)
const { copyText, copied } = useCopyWithToast()

const stringValue = computed(() => (modelValue.value == null ? '' : String(modelValue.value)))
const placeholderText = computed(() => resolveLabel(config.placeholder))
const datalistId = computed(() => (config.datalist?.length ? `${id}-datalist` : undefined))

const inputType = computed(() => {
  if (config.type === 'password' && config.revealable) {
    return revealed.value ? 'text' : 'password'
  }
  return config.type ?? 'text'
})

const showPasswordToggle = computed(() => config.type === 'password' && Boolean(config.revealable))
const showClearBtn = computed(
  () => Boolean(config.clearable) && !disabled && stringValue.value.length > 0,
)
const showCopyBtn = computed(() => Boolean(config.copyable) && stringValue.value.length > 0)

const prefixActionResolved = computed(() => {
  const act = config.prefixAction
  if (!act) return null
  return {
    raw: act,
    label: resolveLabel(act.label),
    tooltip: resolveLabel(act.tooltip || act.label),
    disabled: disabled || Boolean(act.disabled && resolveReactiveOpt(act.disabled, values)),
  }
})

const suffixActionResolved = computed(() => {
  const act = config.suffixAction
  if (!act) return null
  return {
    raw: act,
    label: resolveLabel(act.label),
    tooltip: resolveLabel(act.tooltip || act.label),
    disabled: disabled || Boolean(act.disabled && resolveReactiveOpt(act.disabled, values)),
  }
})

const hasPrefix = computed(() => Boolean(config.prefix || config.prefixAction))
const hasSuffix = computed(
  () =>
    Boolean(config.suffix || config.suffixAction) ||
    showPasswordToggle.value ||
    showClearBtn.value ||
    showCopyBtn.value,
)
const hasAddons = computed(() => hasPrefix.value || hasSuffix.value)

function handleUpdate(val: string | number) {
  const str = String(val)
  modelValue.value = config.uppercase ? str.toUpperCase() : str
}

async function handleInlineAction(action: FieldInlineAction<FormValues, string>) {
  if (disabled) return
  if (action.disabled && resolveReactiveOpt(action.disabled, values)) return
  await action.onClick({
    value: stringValue.value,
    setValue: (next) => {
      const str = next == null ? '' : String(next)
      modelValue.value = config.uppercase ? str.toUpperCase() : str
    },
    values,
    setFieldValue: (name, next) => {
      formCtx?.setFieldValue(name, next)
    },
  })
}

function handleCopy() {
  void copyText(stringValue.value)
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
        <SafeTooltip
          v-if="prefixActionResolved"
          :content="prefixActionResolved.tooltip || undefined"
        >
          <InputGroupButton
            :disabled="prefixActionResolved.disabled"
            :aria-label="prefixActionResolved.tooltip || undefined"
            @click="handleInlineAction(prefixActionResolved.raw)"
          >
            <component :is="prefixActionResolved.raw.icon" v-if="prefixActionResolved.raw.icon" />
            <span v-if="prefixActionResolved.label">{{ prefixActionResolved.label }}</span>
          </InputGroupButton>
        </SafeTooltip>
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
        <SafeTooltip
          v-if="suffixActionResolved"
          :content="suffixActionResolved.tooltip || undefined"
        >
          <InputGroupButton
            :disabled="suffixActionResolved.disabled"
            :aria-label="suffixActionResolved.tooltip || undefined"
            @click="handleInlineAction(suffixActionResolved.raw)"
          >
            <component :is="suffixActionResolved.raw.icon" v-if="suffixActionResolved.raw.icon" />
            <span v-if="suffixActionResolved.label">{{ suffixActionResolved.label }}</span>
          </InputGroupButton>
        </SafeTooltip>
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
  </div>
</template>
