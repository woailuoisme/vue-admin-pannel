import { compact } from 'es-toolkit/array'

export function toAlternateArrayPaths(fieldName: string): string[] {
  const candidates = new Set<string>([
    fieldName,
    fieldName.replace(/\[(\d+)\]/g, '.$1'),
    fieldName.replace(/\.(\d+)(?=\.|$)/g, '[$1]'),
  ])
  return Array.from(candidates)
}

export function extractFormFieldErrors(
  fieldName: string,
  metaErrors: readonly unknown[],
  serverErrors?: Record<string, string[]>,
): Array<{ message: string }> {
  const client = compact(metaErrors).map((err) => ({
    message:
      typeof err === 'string'
        ? err
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : String(err),
  }))

  let serverMessages: string[] = []
  if (serverErrors) {
    for (const candidate of toAlternateArrayPaths(fieldName)) {
      const list = serverErrors[candidate]
      if (list && list.length > 0) {
        serverMessages = list
        break
      }
    }
  }

  return [...client, ...serverMessages.map((message) => ({ message }))]
}

export interface ResolveFormFieldErrorsOptions {
  fieldName: string
  metaErrors: readonly unknown[]
  isTouched: boolean
  isSubmitted: boolean
  isFieldDirty?: boolean
  validateOn?: 'blur' | 'change' | 'submit'
  validatedFieldPaths: ReadonlySet<string>
  serverErrors: Record<string, string[]>
  structureErrors: Record<string, string[]>
  matchesPath: (paths: ReadonlySet<string>, fieldName: string) => boolean
}

export function resolveFormFieldErrors(options: ResolveFormFieldErrorsOptions): Array<{ message: string }> {
  const mergedServer: Record<string, string[]> = {
    ...options.serverErrors,
    ...options.structureErrors,
  }
  const showClient =
    options.isTouched ||
    options.isSubmitted ||
    (options.validateOn === 'change' && Boolean(options.isFieldDirty)) ||
    options.matchesPath(options.validatedFieldPaths, options.fieldName)
  const effectiveMeta = showClient ? options.metaErrors : []
  const items = extractFormFieldErrors(options.fieldName, effectiveMeta, mergedServer)
  const seen = new Set<string>()
  return items.filter((item) => {
    if (!item.message || seen.has(item.message)) return false
    seen.add(item.message)
    return true
  })
}
