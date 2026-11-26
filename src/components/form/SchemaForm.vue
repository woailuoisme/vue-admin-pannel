<script setup lang="ts" generic="TValues extends FormValues = FormValues">
import { computed, nextTick, useTemplateRef } from 'vue'
import type { z } from 'zod'
import { useI18n } from 'vue-i18n'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import SchemaNodeRenderer from './SchemaNodeRenderer.vue'
import type { FormOperation, FormSchemaNode, FormValues } from './types'
import { provideFormSchemaContext, useFormSchema, type FormSchemaContext } from './useFormSchema'

const props = withDefaults(
  defineProps<{
    schema: readonly FormSchemaNode<TValues>[]
    context?: FormSchemaContext<TValues>
    defaultValues?: TValues
    validationSchema?: z.ZodType<unknown>
    operation?: FormOperation
    inlineLabels?: boolean
    onSubmit?: (values: TValues) => Promise<void> | void
    submitLabel?: string
    hideSubmitFooter?: boolean
    class?: string
  }>(),
  {
    context: undefined,
    defaultValues: undefined,
    validationSchema: undefined,
    operation: 'create',
    inlineLabels: false,
    onSubmit: undefined,
    submitLabel: undefined,
    hideSubmitFooter: false,
    class: undefined,
  },
)

const { t } = useI18n()

const resolvedContext: FormSchemaContext<TValues> =
  props.context ??
  useFormSchema<TValues>({
    defaultValues: (props.defaultValues ?? {}) as TValues,
    schema: props.validationSchema,
    operation: props.operation,
    inlineLabels: props.inlineLabels,
    onSubmit: async (values) => {
      await props.onSubmit?.(values)
    },
  })

provideFormSchemaContext(resolvedContext)

const formEl = useTemplateRef<HTMLFormElement>('schemaFormEl')
const isSubmitting = computed(() => resolvedContext.isSubmitting.value)
const isDirty = computed(() => resolvedContext.isDirty.value)
const submitError = computed(() => resolvedContext.submitError.value)
const hasWizard = computed(() => props.schema.some((node) => node.kind === 'wizard'))
const isViewOnly = computed(() => (resolvedContext.operation ?? props.operation) === 'view')

async function handleFormSubmit() {
  await resolvedContext.handleSubmit()
  await nextTick()
  const invalidEl = formEl.value?.querySelector<HTMLElement>(
    '[aria-invalid="true"]:not([disabled])',
  )
  if (invalidEl) {
    if (typeof invalidEl.scrollIntoView === 'function') {
      invalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    invalidEl.focus()
  }
}

defineExpose({
  submit: handleFormSubmit,
  reset: (next?: TValues) => resolvedContext.reset(next),
  setFieldValue: (name: string, val: unknown) => resolvedContext.setFieldValue(name, val),
  isSubmitting,
  isDirty,
  values: resolvedContext.values,
})
</script>

<template>
  <form
    ref="schemaFormEl"
    :class="cn('@container flex flex-col gap-5', props.class)"
    @submit.prevent="handleFormSubmit"
  >
    <Alert v-if="submitError" variant="destructive">
      <AlertDescription>{{ submitError }}</AlertDescription>
    </Alert>

    <FieldGroup>
      <SchemaNodeRenderer
        v-for="(node, idx) in schema"
        :key="node.key ?? idx"
        :node="node as unknown as FormSchemaNode"
      />
    </FieldGroup>

    <slot
      name="footer"
      :is-submitting="isSubmitting"
      :submit="resolvedContext.handleSubmit"
      :reset="resolvedContext.reset"
    >
      <div
        v-if="!hideSubmitFooter && !hasWizard && !isViewOnly"
        class="flex items-center justify-end gap-2"
      >
        <Button type="submit" :disabled="isSubmitting">
          <Spinner v-if="isSubmitting" data-icon="inline-start" />
          {{ submitLabel || t('actions.save') }}
        </Button>
      </div>
    </slot>
  </form>
</template>
