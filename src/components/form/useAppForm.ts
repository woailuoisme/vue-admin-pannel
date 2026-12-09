import {
  computed,
  inject,
  onScopeDispose,
  provide,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import { useForm, type StandardSchemaV1 } from '@tanstack/vue-form'
import { cloneDeep } from 'es-toolkit/object'
import { isEqual } from 'es-toolkit/predicate'
import type { z } from 'zod'
import { extractErrorMessage, isApiError } from '@/lib/api-error'
import { toAlternateArrayPaths } from '@/lib/form-errors'
import { useFormOverlayRegistration } from './overlay-context'
import type { FormOperation, FormValidateMode, FormValues } from './types'
import { extractRequiredFieldsFromZod } from './zod-meta'
import { m } from '@/paraglide/messages'

export interface UseAppFormOptions<TValues extends FormValues = FormValues> {
  defaultValues: MaybeRefOrGetter<TValues>
  schema?: MaybeRefOrGetter<z.ZodType<unknown> | undefined>
  operation?: MaybeRefOrGetter<FormOperation>
  inlineLabels?: MaybeRefOrGetter<boolean>
  validateOn?: FormValidateMode
  /** 提交前裁剪/归一化载荷（如清除隐藏条件字段） */
  transformValues?: (values: TValues, operation: FormOperation) => TValues
  onSubmit: (values: TValues) => Promise<void> | void
}

export type AppFormValidatorFn = () => boolean

export interface AppFormContext<TValues extends FormValues = FormValues> {
  form: ReturnType<typeof useForm<TValues, any, any, any, any, any, any, any, any, any, any, any>>
  values: ComputedRef<TValues>
  operation: ComputedRef<FormOperation>
  inlineLabels: ComputedRef<boolean>
  validateOn: FormValidateMode
  isSubmitting: Readonly<Ref<boolean>>
  isSubmitted: Readonly<Ref<boolean>>
  isDirty: Readonly<Ref<boolean>>
  hasWizard: Readonly<Ref<boolean>>
  requiredFieldPaths: ComputedRef<ReadonlySet<string>>
  validatedFieldPaths: Readonly<Ref<ReadonlySet<string>>>
  serverErrors: Readonly<Ref<Record<string, string[]>>>
  structureErrors: Readonly<Ref<Record<string, string[]>>>
  submitError: Readonly<Ref<string | null>>
  activeUploadCount: Readonly<Ref<number>>
  hasActiveUploads: ComputedRef<boolean>
  getFieldValue: (name: string) => unknown
  setFieldValue: (name: string, next: unknown) => void
  clearFieldError: (name: string) => void
  setStructureError: (name: string, message: string | null) => void
  clearStructureErrors: (prefix?: string) => void
  registerValidator: (key: string, validator: AppFormValidatorFn) => () => void
  markWizardActive: () => () => void
  registerUploadStart: () => void
  registerUploadEnd: () => void
  validateFields: (names: readonly string[]) => Promise<boolean>
  handleSubmit: () => Promise<void>
  reset: (nextValues?: TValues) => void
}

const APP_FORM_CONTEXT_KEY: InjectionKey<AppFormContext<any>> = Symbol('AppFormContext')

function matchesValidatedName(metaPath: string, targetNames: readonly string[]): boolean {
  const alts = toAlternateArrayPaths(metaPath)
  return targetNames.some((n) => alts.some((alt) => alt === n || alt.startsWith(`${n}.`) || alt.startsWith(`${n}[`)))
}

function wrapZodStandardSchema<TValues extends FormValues>(
  schemaGetter: MaybeRefOrGetter<z.ZodType<unknown> | undefined>,
): StandardSchemaV1<TValues, TValues> {
  return {
    '~standard': {
      version: 1,
      vendor: 'vue-admin',
      validate(value: unknown) {
        const schema = toValue(schemaGetter)
        if (!schema) {
          return { value: value as TValues }
        }
        return schema['~standard'].validate(value) as ReturnType<
          StandardSchemaV1<TValues, TValues>['~standard']['validate']
        >
      },
    },
  }
}

function readByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object' || !path) return undefined
  const parts = path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean)
  let current: unknown = obj
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[part]
  }
  return current
}

/**
 * 现代 Vue 3.5 + TanStack Form 表单核心协调器：
 * 自动解析 Zod 必填元数据、映射后端 422 校验错误、追踪活跃上传、协调 `<FormWizard>` / `<FormOverlay>` 与结构化约束校验。
 */
export function useAppForm<TValues extends FormValues = FormValues>(
  options: UseAppFormOptions<TValues>,
): AppFormContext<TValues> {
  const serverErrors = shallowRef<Record<string, string[]>>({})
  const structureErrors = shallowRef<Record<string, string[]>>({})
  const submitError = shallowRef<string | null>(null)
  const activeUploadCount = shallowRef(0)
  const hasWizard = shallowRef(false)
  const validatedFieldPaths = shallowRef<Set<string>>(new Set())
  const customValidators = new Map<string, AppFormValidatorFn>()

  const operation = computed<FormOperation>(() => toValue(options.operation) ?? 'create')
  const inlineLabels = computed(() => Boolean(toValue(options.inlineLabels)))
  const requiredFieldPaths = computed<ReadonlySet<string>>(() => extractRequiredFieldsFromZod(toValue(options.schema)))

  const validateOn = options.validateOn ?? 'blur'
  const standardValidator = wrapZodStandardSchema<TValues>(() => toValue(options.schema))

  const validatorsConfig: Record<string, StandardSchemaV1<TValues, TValues>> = {
    onSubmit: standardValidator,
  }
  if (validateOn === 'blur') {
    validatorsConfig.onBlur = standardValidator
  } else if (validateOn === 'change') {
    validatorsConfig.onChange = standardValidator
    validatorsConfig.onBlur = standardValidator
  }

  let initialSnapshot = cloneDeep(toValue(options.defaultValues))

  const form = useForm({
    defaultValues: cloneDeep(initialSnapshot),
    validators: validatorsConfig,
    onSubmit: async ({ value }) => {
      submitError.value = null
      serverErrors.value = {}
      const payload = options.transformValues ? options.transformValues(value as TValues, operation.value) : value
      try {
        await options.onSubmit(payload as TValues)
      } catch (err) {
        if (isApiError(err) && err.isValidationError && err.errors) {
          serverErrors.value = { ...err.errors }
          submitError.value = err.message || m.actions_operation_failed()
          return
        }
        submitError.value = extractErrorMessage(err)
        throw err
      }
    },
  })

  const values = form.useSelector((state) => state.values) as ComputedRef<TValues>
  const isSubmitting = form.useSelector((state) => state.isSubmitting)
  const isSubmitted = form.useSelector((state) => state.submissionAttempts > 0)
  const isDirty = form.useSelector((state) => state.isDirty)
  const hasActiveUploads = computed(() => activeUploadCount.value > 0)

  function getFieldValue(name: string): unknown {
    return readByPath(values.value, name)
  }

  function setFieldValue(name: string, next: unknown) {
    clearFieldError(name)
    form.setFieldValue(name as never, next as never)
  }

  function clearFieldError(name: string) {
    const candidates = toAlternateArrayPaths(name)
    if (Object.keys(serverErrors.value).length > 0) {
      let changed = false
      const next = { ...serverErrors.value }
      for (const candidate of candidates) {
        if (candidate in next) {
          delete next[candidate]
          changed = true
        }
      }
      if (changed) serverErrors.value = next
    }
    if (Object.keys(structureErrors.value).length > 0) {
      let changed = false
      const next = { ...structureErrors.value }
      for (const candidate of candidates) {
        if (candidate in next) {
          delete next[candidate]
          changed = true
        }
      }
      if (changed) structureErrors.value = next
    }
  }

  function setStructureError(name: string, message: string | null) {
    const next = { ...structureErrors.value }
    if (!message) {
      if (name in next) {
        delete next[name]
        structureErrors.value = next
      }
      return
    }
    next[name] = [message]
    structureErrors.value = next
  }

  function clearStructureErrors(prefix?: string) {
    if (!prefix) {
      if (Object.keys(structureErrors.value).length > 0) {
        structureErrors.value = {}
      }
      return
    }
    const next = { ...structureErrors.value }
    let changed = false
    for (const key of Object.keys(next)) {
      if (key === prefix || key.startsWith(`${prefix}.`) || key.startsWith(`${prefix}[`)) {
        delete next[key]
        changed = true
      }
    }
    if (changed) structureErrors.value = next
  }

  function registerValidator(key: string, validator: AppFormValidatorFn) {
    customValidators.set(key, validator)
    return () => {
      customValidators.delete(key)
      clearStructureErrors(key)
    }
  }

  function markWizardActive() {
    hasWizard.value = true
    return () => {
      hasWizard.value = false
    }
  }

  function registerUploadStart() {
    activeUploadCount.value += 1
  }

  function registerUploadEnd() {
    activeUploadCount.value = Math.max(0, activeUploadCount.value - 1)
  }

  function runCustomValidators(): boolean {
    let valid = true
    for (const fn of customValidators.values()) {
      if (!fn()) {
        valid = false
      }
    }
    return valid
  }

  async function validateFields(names: readonly string[]): Promise<boolean> {
    if (names.length === 0) return true
    const touchedPaths = new Set<string>(validatedFieldPaths.value)
    for (const n of names) touchedPaths.add(n)

    const schema = toValue(options.schema)
    if (schema) {
      await form.validate('submit')
      let hasMatchedError = false
      for (const [metaPath, meta] of Object.entries(form.state.fieldMeta)) {
        const errors = (meta as { errors?: unknown[] } | undefined)?.errors
        if (errors && errors.length > 0 && matchesValidatedName(metaPath, names)) {
          touchedPaths.add(metaPath)
          hasMatchedError = true
        }
      }
      validatedFieldPaths.value = touchedPaths
      return !hasMatchedError
    }

    validatedFieldPaths.value = touchedPaths
    const results = await Promise.all(names.map((name) => form.validateField(name as never, 'submit')))
    return results.every((errors) => !Array.isArray(errors) || errors.length === 0)
  }

  async function handleSubmit() {
    if (operation.value === 'view') return
    if (hasActiveUploads.value) {
      submitError.value = m.form_upload_in_progress()
      return
    }
    clearStructureErrors()
    const customOk = runCustomValidators()
    if (validateOn === 'blur' || validateOn === 'submit') {
      await form.validate(validateOn)
    }
    if (!customOk) {
      await form.validateAllFields('submit')
      return
    }
    await form.handleSubmit()
  }

  function reset(nextValues?: TValues) {
    const resolved = cloneDeep(nextValues ?? initialSnapshot)
    initialSnapshot = cloneDeep(resolved)
    serverErrors.value = {}
    structureErrors.value = {}
    validatedFieldPaths.value = new Set()
    submitError.value = null
    form.reset(resolved as TValues)
  }

  watch(
    () => toValue(options.defaultValues),
    (next) => {
      if (!isEqual(next, initialSnapshot) && !isDirty.value) {
        reset(next)
      }
    },
    { deep: true },
  )

  const context: AppFormContext<TValues> = {
    form: form as AppFormContext<TValues>['form'],
    values,
    operation,
    inlineLabels,
    validateOn,
    isSubmitting,
    isSubmitted,
    isDirty,
    hasWizard,
    requiredFieldPaths,
    validatedFieldPaths,
    serverErrors,
    structureErrors,
    submitError,
    activeUploadCount,
    hasActiveUploads,
    getFieldValue,
    setFieldValue,
    clearFieldError,
    setStructureError,
    clearStructureErrors,
    registerValidator,
    markWizardActive,
    registerUploadStart,
    registerUploadEnd,
    validateFields,
    handleSubmit,
    reset,
  }

  provide(APP_FORM_CONTEXT_KEY, context)

  useFormOverlayRegistration({
    isSubmitting,
    isDirty,
    hasActiveUploads,
    hasWizard,
    submit: handleSubmit,
    reset: () => reset(),
  })

  onScopeDispose(() => {
    customValidators.clear()
  })

  return context
}

export function provideAppFormContext<TValues extends FormValues = FormValues>(ctx: AppFormContext<TValues>): void {
  provide(APP_FORM_CONTEXT_KEY, ctx)
}

export function useAppFormContext<TValues extends FormValues = FormValues>(): AppFormContext<TValues> {
  const ctx = inject<AppFormContext<TValues> | null>(APP_FORM_CONTEXT_KEY, null)
  if (!ctx) {
    throw new Error('useAppFormContext() must be called inside a component using useAppForm() or <AppForm>')
  }
  return ctx
}

export function tryUseAppFormContext<TValues extends FormValues = FormValues>(): AppFormContext<TValues> | null {
  return inject<AppFormContext<TValues> | null>(APP_FORM_CONTEXT_KEY, null)
}
