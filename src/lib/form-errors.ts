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
