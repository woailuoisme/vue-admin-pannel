import { onScopeDispose, readonly, shallowRef } from 'vue'
import { useAsyncQueuer } from '@tanstack/vue-pacer'
import { notify } from '@/components/notification'
import { isApiError } from '@/lib/api-error'
import { m } from '@/paraglide/messages'

export interface BulkExecutionSummary {
  total: number
  succeeded: number
  failed: number
  succeededIds: string[]
  failedIds: string[]
  forbidden: boolean
  errors: string[]
}

export interface BulkProgressState {
  total: number
  settled: number
}

export interface UseBulkActionsOptions {
  resource?: string
  invalidate?: () => Promise<void>
  concurrency?: number
  onCompleted?: (summary: BulkExecutionSummary) => void
}

interface QueuedBulkTask {
  id: string
  run: () => Promise<void>
}

export function useBulkActions(options: UseBulkActionsOptions) {
  const isRunning = shallowRef(false)
  const activeActionKey = shallowRef<string | null>(null)
  const progress = shallowRef<BulkProgressState>({ total: 0, settled: 0 })

  let succeeded = 0
  let failed = 0
  let succeededIds: string[] = []
  let failedIds: string[] = []
  let forbidden = false
  let errors: string[] = []
  let disposed = false
  let resolveBatch: (() => void) | null = null

  function createSummary(total: number): BulkExecutionSummary {
    return {
      total,
      succeeded,
      failed,
      succeededIds: [...succeededIds],
      failedIds: [...failedIds],
      forbidden,
      errors: [...errors],
    }
  }

  const queuer = useAsyncQueuer<QueuedBulkTask>(
    async (task) => {
      await task.run()
    },
    {
      concurrency: Math.max(1, options.concurrency ?? 4),
      started: false,
      throwOnError: false,
      onSuccess: (_result, task) => {
        if (disposed) return
        succeeded += 1
        succeededIds.push(task.id)
        progress.value = { total: progress.value.total, settled: progress.value.settled + 1 }
      },
      onError: (reason, task) => {
        if (disposed) return
        failed += 1
        failedIds.push(task.id)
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
        if (disposed) return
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
    if (disposed || ids.length === 0 || isRunning.value) {
      return {
        total: 0,
        succeeded: 0,
        failed: 0,
        succeededIds: [],
        failedIds: [],
        forbidden: false,
        errors: [],
      }
    }

    isRunning.value = true
    activeActionKey.value = actionKey
    progress.value = { total: ids.length, settled: 0 }
    succeeded = 0
    failed = 0
    succeededIds = []
    failedIds = []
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

      if (disposed) {
        return createSummary(ids.length)
      }

      if (forbidden) {
        const settledSet = new Set([...succeededIds, ...failedIds])
        for (const id of ids) {
          if (!settledSet.has(id)) {
            failedIds.push(id)
          }
        }
        failed = failedIds.length
      }

      if (succeeded > 0) {
        await options.invalidate?.()
      }

      if (disposed) {
        return createSummary(ids.length)
      }

      const summary = createSummary(ids.length)

      if (forbidden) {
        notify().title(m.table_bulk_forbidden()).danger().send({ inbox: true })
      } else if (failed === 0) {
        notify.success(m.table_bulk_all_success({ count: succeeded }))
      } else if (succeeded > 0) {
        notify()
          .title(
            m.table_bulk_partial_summary({
              succeeded,
              failed,
              reason: errors[0] ?? m.table_bulk_unknown_reason(),
            }),
          )
          .warning()
          .send({ inbox: true })
      } else {
        notify()
          .title(errors[0] ?? m.table_bulk_all_failed())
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

  onScopeDispose(() => {
    disposed = true
    queuer.stop()
    queuer.clear()
    queuer.abort()
    resolveBatch?.()
    resolveBatch = null
  })

  return {
    isRunning: readonly(isRunning),
    activeActionKey: readonly(activeActionKey),
    progress: readonly(progress),
    runBatch,
  }
}
