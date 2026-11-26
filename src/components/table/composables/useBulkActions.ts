import { shallowRef } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { isApiError } from '@/lib/api-error'

export interface BulkExecutionSummary {
  total: number
  succeeded: number
  failed: number
  forbidden: boolean
  errors: string[]
}

export interface UseBulkActionsOptions {
  resource: string
  extraInvalidateKeys?: readonly (readonly unknown[])[]
  concurrency?: number
  onCompleted?: (summary: BulkExecutionSummary) => void
}

export function useBulkActions(options: UseBulkActionsOptions) {
  const queryClient = useQueryClient()
  const { t } = useI18n()
  const isRunning = shallowRef(false)
  const activeActionKey = shallowRef<string | null>(null)

  async function runBatch(
    actionKey: string,
    ids: readonly string[],
    executor: (id: string) => Promise<unknown>,
  ): Promise<BulkExecutionSummary> {
    if (ids.length === 0 || isRunning.value) {
      return { total: 0, succeeded: 0, failed: 0, forbidden: false, errors: [] }
    }

    isRunning.value = true
    activeActionKey.value = actionKey

    let succeeded = 0
    let failed = 0
    let forbidden = false
    const errors: string[] = []
    const chunkSize = Math.max(1, options.concurrency ?? 4)

    try {
      for (let offset = 0; offset < ids.length; offset += chunkSize) {
        const chunk = ids.slice(offset, offset + chunkSize)
        // Intentional sequential chunking for early abort on 403 Forbidden
        // eslint-disable-next-line eslint/no-await-in-loop
        const settled = await Promise.allSettled(chunk.map((id) => executor(id)))

        for (const outcome of settled) {
          if (outcome.status === 'fulfilled') {
            succeeded += 1
          } else {
            failed += 1
            const reason = outcome.reason
            if (isApiError(reason)) {
              if (reason.isForbidden) {
                forbidden = true
              }
              if (!errors.includes(reason.message)) {
                errors.push(reason.message)
              }
            } else if (reason instanceof Error && !errors.includes(reason.message)) {
              errors.push(reason.message)
            }
          }
        }

        if (forbidden) {
          failed += Math.max(0, ids.length - (offset + chunk.length))
          break
        }
      }

      if (succeeded > 0) {
        const targets: (readonly unknown[])[] = [
          [options.resource],
          ...(options.extraInvalidateKeys ?? []),
        ]
        await Promise.all(
          targets.map((key) => queryClient.invalidateQueries({ queryKey: [...key] })),
        )
      }

      const summary: BulkExecutionSummary = {
        total: ids.length,
        succeeded,
        failed,
        forbidden,
        errors,
      }

      if (forbidden) {
        toast.error(t('table.bulk.forbidden'))
      } else if (failed === 0) {
        toast.success(t('table.bulk.allSuccess', { count: succeeded }))
      } else if (succeeded > 0) {
        toast.warning(
          t('table.bulk.partialSummary', {
            succeeded,
            failed,
            reason: errors[0] ?? t('table.bulk.unknownReason'),
          }),
        )
      } else {
        toast.error(errors[0] ?? t('table.bulk.allFailed'))
      }

      options.onCompleted?.(summary)
      return summary
    } finally {
      isRunning.value = false
      activeActionKey.value = null
    }
  }

  return {
    isRunning,
    activeActionKey,
    runBatch,
  }
}
