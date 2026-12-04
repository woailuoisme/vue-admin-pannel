<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Check, Copy, Eye, EyeOff, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, resolveActionValue, useScopedActionRunner, type Action } from '@/components/action'
import { SafeTooltip } from '@/components/feedback'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { resolveLabel, resolveReactiveOpt } from '@/lib/reactive'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import type { FieldInlineActionContext, FormValues, TextInputFieldConfig, TextInputInlineAction } from '../types'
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
const { runner: inlineRunner, ownsHost: ownsActionHost } =
  useScopedActionRunner<FieldInlineActionContext<FormValues, string>>()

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
const showClearBtn = computed(() => Boolean(config.clearable) && !disabled && stringValue.value.length > 0)
const showCopyBtn = computed(() => Boolean(config.copyable) && stringValue.value.length > 0)

function isUnifiedAction(
  act: TextInputInlineAction<FormValues, string>,
): act is Action<FieldInlineActionContext<FormValues, string>> {
  return typeof (act as Action<FieldInlineActionContext<FormValues, string>>).toConfig === 'function'
}

function buildInlineContext(): FieldInlineActionContext<FormValues, string> {
  return {
    value: stringValue.value,
    setValue: (next) => {
      const str = next == null ? '' : String(next)
      modelValue.value = config.uppercase ? str.toUpperCase() : str
    },
    values,
    setFieldValue: (name, next) => {
      formCtx?.setFieldValue(name, next)
    },
  }
}

function resolveInlineAction(act?: TextInputInlineAction<FormValues, string>) {
  if (!act) return null
  if (isUnifiedAction(act)) {
    const cfg = act.toConfig()
    const ctx = buildInlineContext()
    if (resolveActionValue(cfg.visible, ctx) === false) return null
    const label = resolveActionValue(cfg.label, ctx) ?? ''
    const tooltip = resolveActionValue(cfg.tooltip, ctx) ?? label
    return {
      isUnified: true as const,
      icon: resolveActionValue(cfg.resolveIcon, ctx) ?? cfg.icon,
      label,
      tooltip,
      disabled: disabled || Boolean(resolveActionValue(cfg.disabled, ctx)) || inlineRunner.pendingKey.value === cfg.key,
      trigger: async () => {
        if (disabled || resolveActionValue(cfg.disabled, ctx)) return
        await inlineRunner.trigger(act, buildInlineContext())
      },
    }
  }
  const label = resolveLabel(act.label)
  const tooltip = resolveLabel(act.tooltip || act.label)
  return {
    isUnified: false as const,
    icon: act.icon,
    label,
    tooltip,
    disabled: disabled || Boolean(act.disabled && resolveReactiveOpt(act.disabled, values)),
    trigger: async () => {
      if (disabled) return
      if (act.disabled && resolveReactiveOpt(act.disabled, values)) return
      await act.onClick(buildInlineContext())
    },
  }
}

const prefixActionResolved = computed(() => resolveInlineAction(config.prefixAction))
const suffixActionResolved = computed(() => resolveInlineAction(config.suffixAction))
const hasUnifiedInlineAction = computed(() =>
  Boolean(prefixActionResolved.value?.isUnified || suffixActionResolved.value?.isUnified),
)

const hasPrefix = computed(() => Boolean(config.prefix || prefixActionResolved.value))
const hasSuffix = computed(
  () =>
    Boolean(config.suffix || suffixActionResolved.value) ||
    showPasswordToggle.value ||
    showClearBtn.value ||
    showCopyBtn.value,
)
const hasAddons = computed(() => hasPrefix.value || hasSuffix.value)

function handleUpdate(val: string | number) {
  const str = String(val)
  modelValue.value = config.uppercase ? str.toUpperCase() : str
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
        <SafeTooltip v-if="prefixActionResolved" :content="prefixActionResolved.tooltip || undefined">
          <InputGroupButton
            :size="prefixActionResolved.label ? 'xs' : 'icon-xs'"
            :disabled="prefixActionResolved.disabled"
            :aria-label="prefixActionResolved.tooltip || undefined"
            @click="prefixActionResolved.trigger"
          >
            <component
              :is="prefixActionResolved.icon"
              v-if="prefixActionResolved.icon"
              :data-icon="prefixActionResolved.label ? 'inline-start' : undefined"
            />
            <span v-if="prefixActionResolved.label">{{ prefixActionResolved.label }}</span>
          </InputGroupButton>
        </SafeTooltip>
        <InputGroupText v-else-if="typeof config.prefix === 'string'">{{ config.prefix }}</InputGroupText>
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
        <InputGroupButton v-if="showClearBtn" size="icon-xs" :aria-label="t('actions.clear')" @click="handleClear">
          <X />
        </InputGroupButton>
        <InputGroupButton
          v-if="showPasswordToggle"
          size="icon-xs"
          :aria-label="revealed ? t('form.hidePassword') : t('form.showPassword')"
          @click="revealed = !revealed"
        >
          <EyeOff v-if="revealed" />
          <Eye v-else />
        </InputGroupButton>
        <InputGroupButton
          v-if="showCopyBtn"
          size="icon-xs"
          :aria-label="t('table.copyable.copyTooltip')"
          @click="handleCopy"
        >
          <Check v-if="copied" />
          <Copy v-else />
        </InputGroupButton>
        <SafeTooltip v-if="suffixActionResolved" :content="suffixActionResolved.tooltip || undefined">
          <InputGroupButton
            :size="suffixActionResolved.label ? 'xs' : 'icon-xs'"
            :disabled="suffixActionResolved.disabled"
            :aria-label="suffixActionResolved.tooltip || undefined"
            @click="suffixActionResolved.trigger"
          >
            <component
              :is="suffixActionResolved.icon"
              v-if="suffixActionResolved.icon"
              :data-icon="suffixActionResolved.label ? 'inline-start' : undefined"
            />
            <span v-if="suffixActionResolved.label">{{ suffixActionResolved.label }}</span>
          </InputGroupButton>
        </SafeTooltip>
        <InputGroupText v-if="typeof config.suffix === 'string'">{{ config.suffix }}</InputGroupText>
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

    <ActionModalHost v-if="ownsActionHost && hasUnifiedInlineAction" :runner="inlineRunner" />
  </div>
</template>
