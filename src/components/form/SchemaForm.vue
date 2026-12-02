<script setup lang="ts" generic="TValues extends FormValues = FormValues">
import { computed, h, inject, nextTick, onBeforeUnmount, useSlots, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave, routeLocationKey } from 'vue-router'
import type { z } from 'zod'
import { useI18n } from 'vue-i18n'
import { ActionModalHost, useActionScope } from '@/components/action'
import { provideSchemaActionContext, provideSchemaNodeRenderer } from '@/components/schema'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import SchemaNodeRenderer from './SchemaNodeRenderer.vue'
import UnsavedChangesBar from './UnsavedChangesBar.vue'
import { resolveFormNodes, hasWizardNode } from './schema-utils'
import type { FormOperation, FormSchemaInput, FormSchemaNode, FormValidateMode, FormValues } from './types'
import { provideFormSchemaContext, useFormSchema, type FormSchemaContext } from './useFormSchema'

const {
  schema,
  context = undefined,
  defaultValues = undefined,
  validationSchema = undefined,
  operation = 'create',
  inlineLabels = false,
  validateOn = 'blur',
  warnOnUnsavedChanges = false,
  onSubmit = undefined,
  submitLabel = undefined,
  hideSubmitFooter = false,
  floatingUnsavedBar = false,
  class: className = undefined,
} = defineProps<{
  schema: readonly FormSchemaInput<TValues>[]
  context?: FormSchemaContext<TValues>
  defaultValues?: TValues
  validationSchema?: z.ZodType<unknown>
  operation?: FormOperation
  inlineLabels?: boolean
  validateOn?: FormValidateMode
  warnOnUnsavedChanges?: boolean
  onSubmit?: (values: TValues) => Promise<void> | void
  submitLabel?: string
  hideSubmitFooter?: boolean
  floatingUnsavedBar?: boolean
  class?: string
}>()

const { t } = useI18n()
const slots = useSlots()

const resolvedSchema = computed(() => resolveFormNodes(schema))

const resolvedContext: FormSchemaContext<TValues> =
  context ??
  useFormSchema<TValues>({
    defaultValues: () => defaultValues ?? ({} as TValues),
    schema: () => validationSchema,
    nodes: () => resolvedSchema.value,
    operation: () => operation,
    inlineLabels: () => inlineLabels,
    validateOn,
    onSubmit: async (values) => {
      await onSubmit?.(values)
    },
  })

provideFormSchemaContext(resolvedContext, (name) => {
  const slot = slots[`field-${name}`]
  return slot ? (slotProps) => slot(slotProps) : undefined
})

provideSchemaNodeRenderer((node) => h(SchemaNodeRenderer, { node: node as FormSchemaNode }), {
  defaultColumns: 1,
})
provideSchemaActionContext(() => resolvedContext.values.value)
const { runner: formActionRunner, ownsHost: ownsActionHost } = useActionScope()

const formEl = useTemplateRef<HTMLFormElement>('schemaFormEl')
const hasWizard = computed(() => hasWizardNode(schema))
const isViewOnly = computed(() => resolvedContext.operation.value === 'view')

const hasRoute = Boolean(inject(routeLocationKey, null))
if (hasRoute) {
  onBeforeRouteLeave(() => {
    if (!warnOnUnsavedChanges) return true
    if (!resolvedContext.isDirty.value || resolvedContext.isSubmitting.value) return true
    return window.confirm(t('form.unsavedDescription'))
  })
}

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!warnOnUnsavedChanges) return
  if (!resolvedContext.isDirty.value || resolvedContext.isSubmitting.value) return
  event.preventDefault()
  event.returnValue = ''
}

watch(
  () => warnOnUnsavedChanges,
  (enabled) => {
    if (typeof window === 'undefined') return
    if (enabled) {
      window.addEventListener('beforeunload', handleBeforeUnload)
    } else {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', handleBeforeUnload)
  }
})

async function handleFormSubmit() {
  await resolvedContext.handleSubmit()
  await nextTick()
  const invalidEl = formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]:not([disabled])')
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
  isSubmitting: resolvedContext.isSubmitting,
  isDirty: resolvedContext.isDirty,
  hasActiveUploads: resolvedContext.hasActiveUploads,
  values: resolvedContext.values,
})
</script>

<template>
  <form ref="schemaFormEl" :class="cn('@container flex flex-col gap-5', className)" @submit.prevent="handleFormSubmit">
    <Alert v-if="resolvedContext.submitError.value" variant="destructive">
      <AlertDescription>{{ resolvedContext.submitError.value }}</AlertDescription>
    </Alert>

    <FieldGroup>
      <SchemaNodeRenderer
        v-for="(node, idx) in resolvedSchema"
        :key="node.key ?? idx"
        :node="node as unknown as FormSchemaNode"
      />
    </FieldGroup>

    <slot
      name="footer"
      :is-submitting="resolvedContext.isSubmitting.value"
      :submit="resolvedContext.handleSubmit"
      :reset="resolvedContext.reset"
    >
      <div v-if="!hideSubmitFooter && !hasWizard && !isViewOnly" class="flex items-center justify-end gap-2">
        <Button type="submit" :disabled="resolvedContext.isSubmitting.value">
          <Spinner v-if="resolvedContext.isSubmitting.value" data-icon="inline-start" />
          {{ submitLabel || t('actions.save') }}
        </Button>
      </div>
    </slot>

    <ActionModalHost v-if="ownsActionHost" :runner="formActionRunner" />

    <UnsavedChangesBar
      v-if="floatingUnsavedBar && !hasWizard && !isViewOnly"
      :dirty="resolvedContext.isDirty.value"
      :submitting="resolvedContext.isSubmitting.value"
      :disabled="resolvedContext.hasActiveUploads.value"
      :save-label="submitLabel"
      @discard="resolvedContext.reset()"
      @save="handleFormSubmit"
    />
  </form>
</template>
