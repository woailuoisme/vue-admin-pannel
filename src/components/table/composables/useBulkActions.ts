import { shallowRef } from 'vue'
import { useAsyncQueuer } from '@tanstack/vue-pacer'
import { useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { resourceKeys } from '@/components/resource/keys'
import { isApiError } from '@/lib/api-error'

export interface BulkExecutionSummary {
  total: number
  succeeded: number
  failed: number
  forbidden: boolean
  errors: string[]
}

export interface BulkProgressState {
  total: number
  settled: number
}

export interface UseBulkActionsOptions {
  resource: string
  extraInvalidateKeys?: readonly (readonly unknown[])[]
  concurrency?: number
  onCompleted?: (summary: BulkExecutionSummary) => void
}

interface QueuedBulkTask {
  id: string
  run: () => Promise<void>
}

export function useBulkActions(options: UseBulkActionsOptions) {
  const queryClient = useQueryClient()
  const { t } = useI18n()
  const isRunning = shallowRef(false)
  const activeActionKey = shallowRef<string | null>(null)
  const progress = shallowRef<BulkProgressState>({ total: 0, settled: 0 })

  let succeeded = 0
  let failed = 0
  let forbidden = false
  let errors: string[] = []
  let resolveBatch: (() => void) | null = null

  const queuer = useAsyncQueuer<QueuedBulkTask>(
    async (task) => {
      await task.run()
    },
    {
      concurrency: Math.max(1, options.concurrency ?? 4),
      started: false,
      throwOnError: false,
      onSuccess: () => {
        succeeded += 1
        progress.value = { total: progress.value.total, settled: progress.value.settled + 1 }
      },
      onError: (reason) => {
        failed += 1
        progress.value = { total: progress.value.total, settled: progress.value.settled + 1 }
        if (isApiError(reason)) {
          if (reason.isForbidden) {
            forbidden = true
            queuer.clear()
            queuer.stop()
            queuer.abort()
          }
          if (!errors.includes(reason.message)) {
            errors.push(reason.message)
          }
        } else if (reason instanceof Error && !errors.includes(reason.message)) {
          errors.push(reason.message)
        }
      },
      onSettled: () => {
        const state = queuer.store.state
        if (state.items.length === 0 && state.activeItems.length === 0) {
          resolveBatch?.()
          resolveBatch = null
        }
      },
    },
  )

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
    progress.value = { total: ids.length, settled: 0 }
    succeeded = 0
    failed = 0
    forbidden = false
    errors = []

    try {
      queuer.stop()
      queuer.clear()
      for (const id of ids) {
        queuer.addItem({
          id,
          run: () => executor(id).then(() => undefined),
        })
      }

      const batchDone = new Promise<void>((resolve) => {
        resolveBatch = resolve
      })
      queuer.start()
      await batchDone

      if (forbidden) {
        const remaining = ids.length - (succeeded + failed)
        if (remaining > 0) {
          failed += remaining
        }
      }

      if (succeeded > 0) {
        const targets: (readonly unknown[])[] = [
          resourceKeys.all(options.resource),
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
        notify().title(t('table.bulk.forbidden')).danger().send({ inbox: true })
      } else if (failed === 0) {
        notify.success(t('table.bulk.allSuccess', { count: succeeded }))
      } else if (succeeded > 0) {
        notify()
          .title(
            t('table.bulk.partialSummary', {
              succeeded,
              failed,
              reason: errors[0] ?? t('table.bulk.unknownReason'),
            }),
          )
          .warning()
          .send({ inbox: true })
      } else {
        notify()
          .title(errors[0] ?? t('table.bulk.allFailed'))
          .danger()
          .send({ inbox: true })
      }

      options.onCompleted?.(summary)
      return summary
    } finally {
      queuer.stop()
      resolveBatch = null
      isRunning.value = false
      activeActionKey.value = null
      progress.value = { total: 0, settled: 0 }
    }
  }

  return {
    isRunning,
    activeActionKey,
    progress,
    runBatch,
  }
}
