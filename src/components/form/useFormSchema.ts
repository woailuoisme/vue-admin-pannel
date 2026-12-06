import {
  computed,
  inject,
  provide,
  readonly,
  shallowRef,
  toValue,
  watch,
  type InjectionKey,
  type MaybeRefOrGetter,
  type VNodeChild,
} from 'vue'
import { useForm, type FormValidateOrFn } from '@tanstack/vue-form'
import { cloneDeep } from 'es-toolkit/object'
import { isEqual } from 'es-toolkit/predicate'
import type { z } from 'zod'
import { notify } from '@/components/notification'
import { extractErrorMessage, isApiError } from '@/lib/api-error'
import { extractFormFieldErrors, toAlternateArrayPaths } from '@/lib/form-errors'
import { applyDehydration, collectFieldConfigs, extractRequiredFieldsFromZod, resolveFormNodes } from './schema-utils'
import type { FormOperation, FormSchemaInput, FormValidateMode, FormValues } from './types'
import { currentLocale } from '@/locales'
import { m } from '@/paraglide/messages'

export interface UseFormSchemaOptions<TValues extends FormValues> {
  defaultValues: MaybeRefOrGetter<TValues>
  schema?: MaybeRefOrGetter<z.ZodType<unknown> | undefined>
  nodes?: MaybeRefOrGetter<readonly FormSchemaInput<TValues>[]>
  operation?: MaybeRefOrGetter<FormOperation | undefined>
  inlineLabels?: MaybeRefOrGetter<boolean | undefined>
  validateOn?: FormValidateMode
  onSubmit: (values: TValues) => Promise<void> | void
}

export function useFormSchema<TValues extends FormValues>(options: UseFormSchemaOptions<TValues>) {
  const serverErrors = shallowRef<Record<string, string[]>>({})
  const structureErrors = shallowRef<Record<string, string[]>>({})
  const submitError = shallowRef<string | null>(null)
  const uploadingFields = shallowRef<Set<string>>(new Set())
  const duplicateKeyValueFields = shallowRef<Set<string>>(new Set())
  const revealedFields = shallowRef<Set<string>>(new Set())
  const operation = computed<FormOperation>(() => toValue(options.operation) ?? 'create')
  const inlineLabels = computed(() => Boolean(toValue(options.inlineLabels)))
  const validateOn: FormValidateMode = options.validateOn ?? 'blur'

  const resolvedZodSchema = computed(() => toValue(options.schema))
  const requiredFieldPaths = computed(() => extractRequiredFieldsFromZod(resolvedZodSchema.value))
  const resolvedNodes = computed(() => (options.nodes ? resolveFormNodes(toValue(options.nodes)) : undefined))
  const hasActiveUploads = computed(() => uploadingFields.value.size > 0)

  const initialDefaults = toValue(options.defaultValues)
  let lastSyncedDefaults: TValues = cloneDeep(initialDefaults)

  // 通过 Standard Schema 适配器动态读取当前 Zod 模式，原生保留多错误与嵌套路径语义
  const dynamicStandardSchema: FormValidateOrFn<TValues> = {
    '~standard': {
      version: 1,
      vendor: 'vue-admin',
      validate: (value: unknown) => {
        const schema = resolvedZodSchema.value
        if (!schema) return { value }
        return schema['~standard'].validate(value)
      },
    },
  }

  const validateModeValidators: Record<
    FormValidateMode,
    Partial<Record<'onChange' | 'onBlur', FormValidateOrFn<TValues>>>
  > = {
    change: { onChange: dynamicStandardSchema },
    blur: { onBlur: dynamicStandardSchema },
    submit: {},
  }

  const form = useForm({
    defaultValues: initialDefaults,
    ...(options.schema !== undefined
      ? {
          validators: {
            onSubmit: dynamicStandardSchema,
            ...validateModeValidators[validateOn],
          },
        }
      : {}),
    onSubmit: async ({ value }) => {
      serverErrors.value = {}
      submitError.value = null
      const payload = applyDehydration(value as TValues, resolvedNodes.value, operation.value)
      try {
        await options.onSubmit(payload)
      } catch (error) {
        if (isApiError(error) && error.isValidationError && error.errors) {
          serverErrors.value = error.errors
          return
        }
        submitError.value = extractErrorMessage(error, String(error))
        throw error
      }
    },
  })

  const values = form.useStore((state) => state.values as TValues)
  const isSubmitting = form.useStore((state) => state.isSubmitting)
  const isDirty = form.useStore((state) => state.isDirty)
  const submissionAttempts = form.useStore((state) => state.submissionAttempts)

  watch(
    () => toValue(options.defaultValues),
    (next) => {
      if (isDirty.value) return
      if (isEqual(next, lastSyncedDefaults)) return
      lastSyncedDefaults = cloneDeep(next)
      form.reset(cloneDeep(next))
    },
  )

  function setFieldValue(fieldName: string, value: unknown) {
    clearFieldError(fieldName)
    form.setFieldValue(fieldName as Parameters<typeof form.setFieldValue>[0], value as never)
  }

  function clearFieldError(fieldName: string) {
    const keys = toAlternateArrayPaths(fieldName)

    if (keys.some((k) => Boolean(serverErrors.value[k]?.length))) {
      const nextServer = { ...serverErrors.value }
      for (const k of keys) delete nextServer[k]
      serverErrors.value = nextServer
    }

    if (keys.some((k) => Boolean(structureErrors.value[k]?.length))) {
      const nextStructure = { ...structureErrors.value }
      for (const k of keys) delete nextStructure[k]
      structureErrors.value = nextStructure
    }
  }

  function setFieldUploading(fieldName: string, uploading: boolean) {
    const next = new Set(uploadingFields.value)
    if (uploading) next.add(fieldName)
    else next.delete(fieldName)
    uploadingFields.value = next
  }

  function setKeyValueDuplicate(fieldName: string, hasDuplicate: boolean) {
    const next = new Set(duplicateKeyValueFields.value)
    const nextErrs = { ...structureErrors.value }
    if (hasDuplicate) {
      next.add(fieldName)
      nextErrs[fieldName] = [m.form_duplicate_key_error()]
    } else {
      next.delete(fieldName)
      delete nextErrs[fieldName]
    }
    duplicateKeyValueFields.value = next
    structureErrors.value = nextErrs
  }

  function validateStructuralRules(): boolean {
    const nextErrors: Record<string, string[]> = {}

    for (const kvField of duplicateKeyValueFields.value) {
      nextErrors[kvField] = [m.form_duplicate_key_error()]
    }

    if (resolvedNodes.value) {
      for (const cfg of collectFieldConfigs(resolvedNodes.value)) {
        if (cfg.kind === 'repeater' && cfg.distinct) {
          const list = values.value[cfg.name]
          if (Array.isArray(list)) {
            const seen = new Map<string, number[]>()
            list.forEach((row, idx) => {
              if (!row || typeof row !== 'object') return
              const rawVal = (row as Record<string, unknown>)[cfg.distinct!]
              if (rawVal === null || rawVal === undefined || rawVal === '') return
              const key = String(rawVal)
              const indices = seen.get(key) ?? []
              indices.push(idx)
              seen.set(key, indices)
            })
            for (const indices of seen.values()) {
              if (indices.length > 1) {
                for (const idx of indices) {
                  nextErrors[`${cfg.name}[${idx}].${cfg.distinct}`] = [m.form_distinct_field_error()]
                }
              }
            }
          }
        }
      }
    }

    structureErrors.value = nextErrors
    return Object.keys(nextErrors).length === 0
  }

  function revealFields(fieldNames: readonly string[]) {
    if (fieldNames.length === 0) return
    const next = new Set(revealedFields.value)
    for (const name of fieldNames) {
      next.add(name)
    }
    revealedFields.value = next
  }

  function reset(nextValues?: TValues) {
    serverErrors.value = {}
    structureErrors.value = {}
    duplicateKeyValueFields.value = new Set()
    submitError.value = null
    revealedFields.value = new Set()
    const target = cloneDeep(nextValues ?? lastSyncedDefaults)
    lastSyncedDefaults = cloneDeep(target)
    form.reset(target)
  }

  function getFieldErrors(fieldName: string, metaErrors: readonly unknown[], isTouched = true) {
    const showClientErrors = isTouched || submissionAttempts.value > 0 || revealedFields.value.has(fieldName)
    const mergedServer = { ...serverErrors.value, ...structureErrors.value }
    return extractFormFieldErrors(fieldName, showClientErrors ? metaErrors : [], mergedServer)
  }

  watch(currentLocale, () => {
    if (Object.keys(structureErrors.value).length > 0) {
      validateStructuralRules()
    }
    const metas = form.state.fieldMeta as Record<string, { errors?: readonly unknown[] } | undefined>
    const hasFieldErrors = Object.values(metas).some((meta) => (meta?.errors?.length ?? 0) > 0)
    if (resolvedZodSchema.value && (submissionAttempts.value > 0 || hasFieldErrors)) {
      void form.validate('submit')
    }
  })

  async function handleSubmit() {
    if (hasActiveUploads.value) {
      notify.warning(m.form_upload_in_progress())
      return
    }
    if (!validateStructuralRules()) {
      return
    }
    if (resolvedZodSchema.value && validateOn !== 'submit') {
      await form.validate(validateOn)
    }
    await form.handleSubmit()
  }

  return {
    form,
    operation,
    inlineLabels,
    values,
    isSubmitting,
    isDirty,
    submissionAttempts,
    hasActiveUploads,
    requiredFieldPaths,
    serverErrors: readonly(serverErrors),
    structureErrors: readonly(structureErrors),
    submitError: readonly(submitError),
    setFieldValue,
    clearFieldError,
    setFieldUploading,
    setKeyValueDuplicate,
    revealFields,
    reset,
    getFieldErrors,
    handleSubmit,
  }
}

export type FormSchemaContext<TValues extends FormValues = FormValues> = ReturnType<typeof useFormSchema<TValues>>

const FORM_CONTEXT_KEY: InjectionKey<FormSchemaContext<FormValues>> = Symbol('admin-schema-form')
const FORM_SLOTS_KEY: InjectionKey<(name: string) => ((props: Record<string, unknown>) => VNodeChild) | undefined> =
  Symbol('admin-schema-form-slots')

export function provideFormSchemaContext<TValues extends FormValues>(
  context: FormSchemaContext<TValues>,
  slotResolver?: (name: string) => ((props: Record<string, unknown>) => VNodeChild) | undefined,
) {
  provide(FORM_CONTEXT_KEY, context as unknown as FormSchemaContext<FormValues>)
  if (slotResolver) {
    provide(FORM_SLOTS_KEY, slotResolver)
  }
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

export function useFormFieldSlotResolver() {
  return inject(FORM_SLOTS_KEY, null)
}
