<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { hasWizardNode, SchemaForm, type FormSchemaInput, type FormValues } from '@/components/form'
import { AdaptiveOverlay, resolveOverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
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

const formRef = useTemplateRef<{
  submit: () => Promise<void>
  reset: (next?: FormValues) => void
  isDirty: boolean
  isSubmitting: boolean
}>('resourceFormRef')

const formCtx = computed<ResourceFormContext<unknown>>(() => ({
  t,
  locale,
  deps,
}))

const schema = computed<FormSchemaInput<FormValues>[]>(() => config.schema(editing, formCtx.value))

const hasWizard = computed(() => hasWizardNode(schema.value))

const defaultValues = computed<FormValues>(() => config.toFormValues(editing, formCtx.value))

const modalTitle = computed(() =>
  editing ? (config.editTitle?.(editing) ?? config.createTitle()) : config.createTitle(),
)

const submitLabel = computed(() =>
  editing
    ? (config.updateSubmitLabel?.() ?? t('actions.save'))
    : (config.createSubmitLabel?.() ?? t('actions.save')),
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
  <AdaptiveOverlay
    v-model:open="open"
    :title="modalTitle"
    :description="config.description?.()"
    :options="overlayOptions"
    :dirty="Boolean(formRef?.isDirty)"
    :busy="Boolean(formRef?.isSubmitting)"
  >
    <SchemaForm
      v-if="open"
      ref="resourceFormRef"
      :key="editing?.id ?? 'create'"
      :operation="editing ? 'edit' : 'create'"
      :schema="schema"
      :default-values="defaultValues"
      :validation-schema="config.validationSchema"
      :on-submit="handleSubmit"
      hide-submit-footer
    />

    <template v-if="!hasWizard" #footer="{ requestClose }">
      <Button
        type="button"
        variant="outline"
        :disabled="Boolean(formRef?.isSubmitting)"
        @click="requestClose"
      >
        {{ t('actions.cancel') }}
      </Button>
      <Button type="button" :disabled="Boolean(formRef?.isSubmitting)" @click="formRef?.submit()">
        <Spinner v-if="formRef?.isSubmitting" data-icon="inline-start" />
        {{ submitLabel }}
      </Button>
    </template>
  </AdaptiveOverlay>
</template>
