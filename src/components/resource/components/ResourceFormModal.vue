<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { hasWizardNode, SchemaForm, type FormSchemaInput, type FormValues } from '@/components/form'
import { AdaptiveOverlay, resolveOverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import type { ResourceFormConfig, ResourceFormContext, ResourceRecord } from '../types'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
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
  deps: props.deps,
}))

const schema = computed<FormSchemaInput<FormValues>[]>(() =>
  props.config.schema(props.editing, formCtx.value),
)

const hasWizard = computed(() => hasWizardNode(schema.value))

const defaultValues = computed<FormValues>(() =>
  props.config.toFormValues(props.editing, formCtx.value),
)

watch(
  [open, defaultValues],
  ([isOpen, next]) => {
    if (!isOpen || props.editing || !formRef.value || formRef.value.isDirty) return
    formRef.value.reset(next)
  },
  { deep: true },
)

const modalTitle = computed(() =>
  props.editing
    ? (props.config.editTitle?.(props.editing) ?? props.config.createTitle())
    : props.config.createTitle(),
)

const submitLabel = computed(() =>
  props.editing
    ? (props.config.updateSubmitLabel?.() ?? t('actions.save'))
    : (props.config.createSubmitLabel?.() ?? t('actions.save')),
)

const overlayOptions = computed(() =>
  resolveOverlayOptions(
    props.config,
    props.editing ? props.config.editOverlay : props.config.createOverlay,
    { presentation: 'dialog', size: 'lg', scrollable: 'body', responsive: 'drawer' },
  ),
)

async function handleSubmit(values: FormValues) {
  const payload =
    props.editing && props.config.toUpdatePayload
      ? props.config.toUpdatePayload(values, props.editing, formCtx.value)
      : props.config.toCreatePayload(values, formCtx.value)

  await props.onSubmitPayload(payload, props.editing?.id)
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
