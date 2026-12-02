<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { FormOverlay, type FormSchemaInput, type FormValues } from '@/components/form'
import { resolveOverlayOptions } from '@/components/overlay'
import type { ResourceFormConfig, ResourceFormContext, ResourceRecord } from '../types'

const open = defineModel<boolean>('open', { default: false })

const { config, editing, deps, onSubmitPayload } = defineProps<{
  // eslint-disable-next-line typescript/no-explicit-any
  config: ResourceFormConfig<any, any, any, any, any>
  editing: ResourceRecord | null
  deps: unknown
  onSubmitPayload: (payload: unknown, editingId?: string) => Promise<void>
}>()

const { t, locale } = useI18n()

const formCtx = computed<ResourceFormContext<unknown>>(() => ({
  t,
  locale,
  deps,
}))

const schema = computed<FormSchemaInput<FormValues>[]>(() => config.schema(editing, formCtx.value))
const defaultValues = computed<FormValues>(() => config.toFormValues(editing, formCtx.value))
const modalTitle = computed(() =>
  editing ? (config.editTitle?.(editing) ?? config.createTitle()) : config.createTitle(),
)
const submitLabel = computed(() =>
  editing ? (config.updateSubmitLabel?.() ?? t('actions.save')) : (config.createSubmitLabel?.() ?? t('actions.save')),
)

const overlayOptions = computed(() =>
  resolveOverlayOptions(config, editing ? config.editOverlay : config.createOverlay, {
    presentation: 'dialog',
    size: 'lg',
    scrollable: 'body',
    responsive: 'drawer',
  }),
)

async function handleSubmit(values: FormValues) {
  const payload =
    editing && config.toUpdatePayload
      ? config.toUpdatePayload(values, editing, formCtx.value)
      : config.toCreatePayload(values, formCtx.value)

  await onSubmitPayload(payload, editing?.id)
  open.value = false
}
</script>

<template>
  <FormOverlay
    v-model:open="open"
    :form-key="editing?.id ?? 'create'"
    :operation="editing ? 'edit' : 'create'"
    :title="modalTitle"
    :description="config.description?.()"
    :options="overlayOptions"
    :schema="schema"
    :default-values="defaultValues"
    :validation-schema="config.validationSchema"
    :submit-label="submitLabel"
    :on-submit="handleSubmit"
  />
</template>
