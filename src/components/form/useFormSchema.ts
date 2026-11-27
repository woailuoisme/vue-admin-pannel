import { inject, provide, readonly, shallowRef, type InjectionKey } from 'vue'
import { useForm } from '@tanstack/vue-form'
import type { z } from 'zod'
import { isApiError } from '@/lib/api-error'
import { extractFormFieldErrors } from '@/lib/form-errors'
import type { FormOperation, FormValues } from './types'

export interface UseFormSchemaOptions<TValues extends FormValues> {
  defaultValues: TValues
  schema?: z.ZodType<unknown>
  operation?: FormOperation
  inlineLabels?: boolean
  onSubmit: (values: TValues) => Promise<void> | void
}

export function useFormSchema<TValues extends FormValues>(options: UseFormSchemaOptions<TValues>) {
  const serverErrors = shallowRef<Record<string, string[]>>({})
  const submitError = shallowRef<string | null>(null)
  const operation: FormOperation = options.operation ?? 'create'
  const inlineLabels = Boolean(options.inlineLabels)

  const form = useForm({
    defaultValues: options.defaultValues,
    ...(options.schema
      ? {
          validators: {
            // eslint-disable-next-line typescript/no-explicit-any
            onSubmit: options.schema as any,
          },
        }
      : {}),
    onSubmit: async ({ value }) => {
      serverErrors.value = {}
      submitError.value = null
      try {
        await options.onSubmit(value as TValues)
      } catch (error) {
        if (isApiError(error) && error.isValidationError && error.errors) {
          serverErrors.value = error.errors
          return
        }
        submitError.value = error instanceof Error ? error.message : String(error)
        throw error
      }
    },
  })

  const values = form.useStore((state) => state.values as TValues)
  const isSubmitting = form.useStore((state) => state.isSubmitting)
  const isDirty = form.useStore((state) => state.isDirty)

  function setFieldValue(fieldName: string, value: unknown) {
    clearServerError(fieldName)
    // eslint-disable-next-line typescript/no-explicit-any
    form.setFieldValue(fieldName as any, value as any)
  }

  function clearServerError(fieldName: string) {
    if (!serverErrors.value[fieldName]?.length) return
    const next = { ...serverErrors.value }
    delete next[fieldName]
    serverErrors.value = next
  }

  function reset(nextValues?: TValues) {
    serverErrors.value = {}
    submitError.value = null
    form.reset(nextValues ?? options.defaultValues)
  }

  function getFieldErrors(fieldName: string, metaErrors: readonly unknown[]) {
    return extractFormFieldErrors(fieldName, metaErrors, serverErrors.value)
  }

  return {
    form,
    operation,
    inlineLabels,
    values,
    isSubmitting,
    isDirty,
    serverErrors: readonly(serverErrors),
    submitError: readonly(submitError),
    setFieldValue,
    clearServerError,
    reset,
    getFieldErrors,
    handleSubmit: () => form.handleSubmit(),
  }
}

export type FormSchemaContext<TValues extends FormValues = FormValues> = ReturnType<
  typeof useFormSchema<TValues>
>

const FORM_CONTEXT_KEY: InjectionKey<FormSchemaContext<FormValues>> = Symbol('admin-schema-form')

export function provideFormSchemaContext<TValues extends FormValues>(
  context: FormSchemaContext<TValues>,
) {
  provide(FORM_CONTEXT_KEY, context as unknown as FormSchemaContext<FormValues>)
}

export function tryUseFormSchemaContext<TValues extends FormValues = FormValues>() {
  const ctx = inject(FORM_CONTEXT_KEY, null)
  return ctx as FormSchemaContext<TValues> | null
}

export function useFormSchemaContext<TValues extends FormValues = FormValues>() {
  const ctx = inject(FORM_CONTEXT_KEY)
  if (!ctx) {
    throw new Error('useFormSchemaContext must be used inside <SchemaForm>')
  }
  return ctx as unknown as FormSchemaContext<TValues>
}
