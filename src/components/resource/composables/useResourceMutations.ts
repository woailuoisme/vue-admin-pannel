import { toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { notify } from '@/components/notification'
import type { PaginatedResponse } from '@/lib/api-types'
import { isApiError } from '@/lib/api-error'
import { i18n } from '@/locales'
import { resourceKeys } from '../keys'
import type { DataProvider, ResourceOptimisticPatchInput, ResourceRecord } from '../types'
import { useDataProvider } from './useResourceContext'

export interface ResourceMutationMessages {
  created?: string
  updated?: string
  deleted?: string
}

export interface UseResourceMutationsOptions {
  resource: MaybeRefOrGetter<string>
  dataProvider?: DataProvider
  extraInvalidateKeys?: MaybeRefOrGetter<readonly (readonly unknown[])[] | undefined>
  messages?: MaybeRefOrGetter<ResourceMutationMessages>
  /** 当变更仅在 SchemaForm 内部执行时，422 校验错误将映射至字段内联，避免重复弹出 Toast */
  suppressValidationToast?: boolean
  onSuccessMessage?: (message: string) => void
  onError?: (error: unknown, suppressValidationToast: boolean) => void
}

function defaultHandleMutationError(error: unknown, suppressValidationToast = false) {
  if (!isApiError(error)) {
    notify.error(error instanceof Error ? error.message : i18n.global.t('actions.operationFailed'))
    return
  }
  if (error.isForbidden || (suppressValidationToast && error.isValidationError)) {
    return
  }
  notify.error(error.message)
}

/**
 * 统一资源变更引擎：
 * 1. 基于 DataProvider 提供标准 create / patch / delete TanStack Mutations 与级联缓存失效
 * 2. 提供 optimisticPatch：跨 list/detail 缓存快照、瞬时乐观合并、失败精确回滚与 Sonner Undo 动作
 */
export function useResourceMutations<
  TItem extends ResourceRecord,
  TCreatePayload = Partial<TItem>,
  TPatchPayload extends object = Partial<TItem>,
>(options: UseResourceMutationsOptions) {
  const queryClient = useQueryClient()
  const dataProvider = options.dataProvider ?? useDataProvider()
  const optimisticVersions = new Map<string, number>()
  const optimisticQueues = new Map<string, Promise<unknown>>()

  const emitSuccess = options.onSuccessMessage ?? ((msg: string) => notify.success(msg))
  const emitError = options.onError ?? defaultHandleMutationError

  const resolvedResource = () => toValue(options.resource)

  async function invalidateAll() {
    const extraKeys = toValue(options.extraInvalidateKeys) ?? []
    const targets: (readonly unknown[])[] = [resourceKeys.all(resolvedResource()), ...extraKeys]
    await Promise.all(targets.map((key) => queryClient.invalidateQueries({ queryKey: [...key] })))
  }

  let suppressNextMutate = false

  function createResourceMutation<TVariables, TResult>(
    executor: (variables: TVariables) => Promise<TResult>,
    messageKey: keyof ResourceMutationMessages,
  ) {
    return useMutation({
      mutationFn: executor,
      onMutate: () => {
        const suppress = suppressNextMutate
        suppressNextMutate = false
        return { suppress }
      },
      onSuccess: async () => {
        await invalidateAll()
        const msg = toValue(options.messages)?.[messageKey]
        if (msg) {
          emitSuccess(msg)
        }
      },
      onError: (err, _vars, context) => {
        const suppress = Boolean(options.suppressValidationToast || context?.suppress)
        emitError(err, suppress)
      },
    })
  }

  const createMutation = createResourceMutation<TCreatePayload, TItem>(
    (payload) => dataProvider.create<TItem, TCreatePayload>(resolvedResource(), payload),
    'created',
  )

  const patchMutation = createResourceMutation<{ id: string; data: TPatchPayload }, TItem>(
    (vars) => dataProvider.update<TItem, TPatchPayload>(resolvedResource(), vars.id, vars.data),
    'updated',
  )

  const deleteMutation = createResourceMutation<string, void>(
    (id) => dataProvider.deleteOne(resolvedResource(), id),
    'deleted',
  )

  async function submitRecord(payload: TCreatePayload | TPatchPayload, editingId?: string) {
    suppressNextMutate = true
    let pending: Promise<TItem>
    try {
      pending = editingId
        ? patchMutation.mutateAsync({ id: editingId, data: payload as TPatchPayload })
        : createMutation.mutateAsync(payload as TCreatePayload)
    } finally {
      suppressNextMutate = false
    }
    return await pending
  }

  function applyCachePatch(id: string, patch: Partial<TItem>) {
    const resName = resolvedResource()
    queryClient.setQueriesData<PaginatedResponse<TItem>>({ queryKey: [...resourceKeys.lists(resName)] }, (prev) => {
      if (!prev) return prev
      return {
        ...prev,
        items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }
    })

    queryClient.setQueriesData<Record<string, unknown>>({ queryKey: [...resourceKeys.detail(resName, id)] }, (prev) =>
      prev ? { ...prev, ...patch } : prev,
    )
  }

  function captureRecordSnapshots(id: string) {
    const resName = resolvedResource()
    const listSnapshots = queryClient
      .getQueriesData<PaginatedResponse<TItem>>({ queryKey: [...resourceKeys.lists(resName)] })
      .flatMap(([key, data]) => {
        const prevItem = data?.items.find((item) => item.id === id)
        return prevItem ? [{ key, prevItem }] : []
      })

    const detailSnapshots = queryClient
      .getQueriesData<TItem>({ queryKey: [...resourceKeys.detail(resName, id)] })
      .flatMap(([key, data]) => (data ? [{ key, prevDetail: data }] : []))

    return { listSnapshots, detailSnapshots }
  }

  function restoreRecordSnapshots(id: string, snapshots: ReturnType<typeof captureRecordSnapshots>) {
    for (const { key, prevItem } of snapshots.listSnapshots) {
      queryClient.setQueryData<PaginatedResponse<TItem>>(key, (curr) =>
        curr
          ? {
              ...curr,
              items: curr.items.map((item) => (item.id === id ? prevItem : item)),
            }
          : curr,
      )
    }
    for (const { key, prevDetail } of snapshots.detailSnapshots) {
      queryClient.setQueryData(key, prevDetail)
    }
  }

  async function executeOptimisticPatch(
    input: ResourceOptimisticPatchInput<TItem, TPatchPayload>,
    isUndo = false,
  ): Promise<TItem> {
    const nextVersion = (optimisticVersions.get(input.id) ?? 0) + 1
    optimisticVersions.set(input.id, nextVersion)

    await queryClient.cancelQueries({ queryKey: [...resourceKeys.all(resolvedResource())] })

    const snapshots = captureRecordSnapshots(input.id)
    const optimisticPatch = (input.optimisticFields ?? input.data) as Partial<TItem>
    applyCachePatch(input.id, optimisticPatch)

    try {
      const updated = await dataProvider.update<TItem, TPatchPayload>(resolvedResource(), input.id, input.data)
      if (optimisticVersions.get(input.id) === nextVersion) {
        optimisticVersions.delete(input.id)
        applyCachePatch(input.id, updated)
        void invalidateAll()
      }

      if (!isUndo && input.successMessage) {
        if (input.undoData) {
          const undoPayload = input.undoData
          notify()
            .title(input.successMessage)
            .success()
            .action({
              label: i18n.global.t('actions.undo'),
              onClick: () => {
                void scheduleOptimisticPatch(
                  {
                    id: input.id,
                    data: undoPayload,
                    optimisticFields: input.undoOptimisticFields,
                    successMessage: input.undoMessage ?? i18n.global.t('actions.undoDone'),
                  },
                  true,
                ).catch(() => {})
              },
            })
            .send()
        } else {
          emitSuccess(input.successMessage)
        }
      } else if (isUndo && input.successMessage) {
        emitSuccess(input.successMessage)
      }

      return updated
    } catch (error) {
      if (optimisticVersions.get(input.id) === nextVersion) {
        optimisticVersions.delete(input.id)
        restoreRecordSnapshots(input.id, snapshots)
      }
      emitError(error, Boolean(options.suppressValidationToast))
      throw error
    }
  }

  function scheduleOptimisticPatch(
    input: ResourceOptimisticPatchInput<TItem, TPatchPayload>,
    isUndo = false,
  ): Promise<TItem> {
    const prev = optimisticQueues.get(input.id) ?? Promise.resolve()
    const next = prev.catch(() => undefined).then(() => executeOptimisticPatch(input, isUndo))
    const cleanup = next
      .catch(() => undefined)
      .finally(() => {
        if (optimisticQueues.get(input.id) === cleanup) {
          optimisticQueues.delete(input.id)
        }
      })
    optimisticQueues.set(input.id, cleanup)
    return next
  }

  return {
    createMutation,
    patchMutation,
    deleteMutation,
    submitRecord,
    optimisticPatch: (input: ResourceOptimisticPatchInput<TItem, TPatchPayload>) =>
      scheduleOptimisticPatch(input, false),
    invalidateAll,
  }
}
