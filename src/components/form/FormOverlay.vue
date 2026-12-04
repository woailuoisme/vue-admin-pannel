<script setup lang="ts" generic="TValues extends FormValues = FormValues">
import { computed, useTemplateRef } from 'vue'
import type { ComponentExposed } from 'vue-component-type-helpers'
import { useI18n } from 'vue-i18n'
import { AdaptiveOverlay, type OverlayOptions, type ResolvedOverlayOptions } from '@/components/overlay'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import type { z } from 'zod'
import { hasWizardNode } from './schema-utils'
import SchemaForm from './SchemaForm.vue'
import type { FormOperation, FormSchemaInput, FormValues } from './types'

const open = defineModel<boolean>('open', { default: false })

const {
  formKey,
  title,
  description,
  badge,
  options,
  operation = 'create',
  schema,
  validationSchema,
  defaultValues,
  submitLabel,
  busy = false,
  onSubmit,
} = defineProps<{
  formKey?: string | number
  title: string
  description?: string
  badge?: string
  options?: OverlayOptions | ResolvedOverlayOptions
  operation?: FormOperation
  schema: readonly FormSchemaInput<TValues>[]
  validationSchema?: z.ZodType<unknown>
  defaultValues?: TValues
  submitLabel?: string
  busy?: boolean
  onSubmit: (values: TValues) => Promise<void> | void
}>()

const { t } = useI18n()

type SchemaFormExposed = ComponentExposed<typeof SchemaForm<TValues>>
const formRef = useTemplateRef<SchemaFormExposed>('schemaFormRef')

defineExpose({
  submit: () => formRef.value?.submit(),
  reset: (next?: TValues) => formRef.value?.reset(next),
  setFieldValue: (name: string, val: unknown) => formRef.value?.setFieldValue(name, val),
  values: computed(() => formRef.value?.values),
})

const hasWizard = computed(() => hasWizardNode(schema))
const isSubmitting = computed(() => Boolean(formRef.value?.isSubmitting))
const hasActiveUploads = computed(() => Boolean(formRef.value?.hasActiveUploads))
const isBusy = computed(() => Boolean(formRef.value?.isSubmitting || hasActiveUploads.value || busy))
</script>

<template>
  <AdaptiveOverlay
    v-model:open="open"
    :title="title"
    :description="description"
    :badge="badge"
    :options="options"
    :dirty="Boolean(formRef?.isDirty)"
    :busy="isBusy"
  >
    <SchemaForm
      v-if="open"
      :key="formKey"
      ref="schemaFormRef"
      :operation="operation"
      :schema="schema"
      :default-values="defaultValues"
      :validation-schema="validationSchema"
      :on-submit="onSubmit"
      hide-submit-footer
    />

    <template v-if="!hasWizard" #footer="{ requestClose }">
      <Button type="button" variant="outline" :disabled="isSubmitting" @click="requestClose">
        {{ t('actions.cancel') }}
      </Button>
      <Button type="button" :disabled="isBusy" @click="formRef?.submit()">
        <Spinner v-if="isSubmitting" data-icon="inline-start" />
        {{ submitLabel || t('actions.save') }}
      </Button>
    </template>
  </AdaptiveOverlay>
</template>
