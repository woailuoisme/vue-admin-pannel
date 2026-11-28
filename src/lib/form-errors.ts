import { compact } from 'es-toolkit/array'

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
  const server = (serverErrors?.[fieldName] ?? []).map((message) => ({ message }))
  return [...client, ...server]
}
