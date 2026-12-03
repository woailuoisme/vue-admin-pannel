import { toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { notify } from '@/components/notification'
import { isApiError } from '@/lib/api-error'
import type { PaginatedResponse } from '@/lib/api-types'
import { i18n } from '@/locales'

export interface CrudRecord {
  id: string
}

export interface CrudMutationKeys {
  readonly all: readonly unknown[]
  readonly lists: readonly unknown[]
  readonly detail?: (id: string) => readonly unknown[]
}

export interface CrudMutationMessages {
  created?: string
  updated?: string
  deleted?: string
}

export interface OptimisticPatchInput<
  TItem extends CrudRecord,
  TPatch extends object,
  TResult extends CrudRecord = TItem,
> {
  id: string
  data: TPatch
  /** 可选同步乐观展示字段（当列表项结构与 PATCH Payload 存在差异时） */
  optimisticFields?: Partial<TItem>
  /** 将服务端返回的详情结构映射为列表行局部补丁（避免详情私有字段混入列表缓存） */
  mapResultToItem?: (result: TResult) => Partial<TItem>
  successMessage?: string
  /** 静默错误 Toast（例如由单元格编辑器统一承接错误提示时） */
  suppressErrorToast?: boolean
  /** 传入反向恢复数据，成功后将在 Toast 上展示「撤销」按钮 */
  undoData?: TPatch
  undoOptimisticFields?: Partial<TItem>
  undoMessage?: string
}

export interface UseCrudMutationsOptions<
  TItem extends CrudRecord,
  TCreatePayload = Partial<TItem>,
  TPatchPayload extends object = Partial<TItem>,
  TResult extends CrudRecord = TItem,
> {
  keys: CrudMutationKeys
  createFn?: (payload: TCreatePayload) => Promise<TResult>
  updateFn?: (id: string, data: TPatchPayload) => Promise<TResult>
  deleteFn?: (id: string) => Promise<void>
  extraInvalidateKeys?: MaybeRefOrGetter<readonly (readonly unknown[])[] | undefined>
  messages?: MaybeRefOrGetter<CrudMutationMessages>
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
 * 统一领域 CRUD 变更 Composable（纯 http / queryKeys 驱动）：
 * 1. 基于显式 API 函数与 Query Key 工厂提供标准 create / patch / delete TanStack Mutations 与级联失效
 * 2. 提供 optimisticPatch：按 id 串行排队、跨 list/detail 缓存快照回滚与 Sonner Undo 动作
 */
export function useCrudMutations<
  TItem extends CrudRecord,
  TCreatePayload = Partial<TItem>,
  TPatchPayload extends object = Partial<TItem>,
  TResult extends CrudRecord = TItem,
>(options: UseCrudMutationsOptions<TItem, TCreatePayload, TPatchPayload, TResult>) {
  const queryClient = useQueryClient()
  const optimisticQueues = new Map<string, Promise<unknown>>()

  const emitSuccess = options.onSuccessMessage ?? ((msg: string) => notify.success(msg))
  const emitError = options.onError ?? defaultHandleMutationError

  async function invalidateAll() {
    const extraKeys = toValue(options.extraInvalidateKeys) ?? []
    const targets: (readonly unknown[])[] = [options.keys.all, ...extraKeys]
    await Promise.all(targets.map((key) => queryClient.invalidateQueries({ queryKey: [...key] })))
  }

  function createDomainMutation<TVariables, TOutput>(
    executor: (variables: TVariables) => Promise<TOutput>,
    messageKey: keyof CrudMutationMessages,
  ) {
    return useMutation({
      mutationFn: executor,
      onSuccess: async () => {
        await invalidateAll()
        const msg = toValue(options.messages)?.[messageKey]
        if (msg) {
          emitSuccess(msg)
        }
      },
      onError: (err) => {
        emitError(err, Boolean(options.suppressValidationToast))
      },
    })
  }

  const createMutation = createDomainMutation<TCreatePayload, TResult>((payload) => {
    if (!options.createFn) {
      return Promise.reject(new Error('useCrudMutations: createFn is not configured'))
    }
    return options.createFn(payload)
  }, 'created')

  const patchMutation = createDomainMutation<{ id: string; data: TPatchPayload }, TResult>((vars) => {
    if (!options.updateFn) {
      return Promise.reject(new Error('useCrudMutations: updateFn is not configured'))
    }
    return options.updateFn(vars.id, vars.data)
  }, 'updated')

  const deleteMutation = createDomainMutation<string, void>((id) => {
    if (!options.deleteFn) {
      return Promise.reject(new Error('useCrudMutations: deleteFn is not configured'))
    }
    return options.deleteFn(id)
  }, 'deleted')

  const formSubmitMutation = useMutation<
    TResult,
    unknown,
    { payload: TCreatePayload | TPatchPayload; editingId?: string }
  >({
    mutationFn: ({ payload, editingId }) => {
      if (editingId) {
        if (!options.updateFn) {
          return Promise.reject(new Error('useCrudMutations: updateFn is not configured'))
        }
        return options.updateFn(editingId, payload as TPatchPayload)
      }
      if (!options.createFn) {
        return Promise.reject(new Error('useCrudMutations: createFn is not configured'))
      }
      return options.createFn(payload as TCreatePayload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateAll()
      const msgKey: keyof CrudMutationMessages = vars.editingId ? 'updated' : 'created'
      const msg = toValue(options.messages)?.[msgKey]
      if (msg) {
        emitSuccess(msg)
      }
    },
    onError: (err) => {
      emitError(err, true)
    },
  })

  function submitRecord(payload: TCreatePayload | TPatchPayload, editingId?: string) {
    return formSubmitMutation.mutateAsync({ payload, editingId })
  }

  function applyCachePatch(
    id: string,
    listPatch: Partial<TItem>,
    detailPatch: Record<string, unknown> = listPatch as Record<string, unknown>,
  ) {
    queryClient.setQueriesData<PaginatedResponse<TItem>>({ queryKey: [...options.keys.lists] }, (prev) => {
      if (!prev) return prev
      return {
        ...prev,
        items: prev.items.map((item) => (item.id === id ? { ...item, ...listPatch } : item)),
      }
    })

    if (options.keys.detail) {
      queryClient.setQueriesData<Record<string, unknown>>({ queryKey: [...options.keys.detail(id)] }, (prev) =>
        prev ? { ...prev, ...detailPatch } : prev,
      )
    }
  }

  function captureRecordSnapshots(id: string) {
    const listSnapshots = queryClient
      .getQueriesData<PaginatedResponse<TItem>>({ queryKey: [...options.keys.lists] })
      .flatMap(([key, data]) => {
        const prevItem = data?.items.find((item) => item.id === id)
        return prevItem ? [{ key, prevItem }] : []
      })

    const detailSnapshots = options.keys.detail
      ? queryClient
          .getQueriesData<TItem>({ queryKey: [...options.keys.detail(id)] })
          .flatMap(([key, data]) => (data ? [{ key, prevDetail: data }] : []))
      : []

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
    input: OptimisticPatchInput<TItem, TPatchPayload, TResult>,
    isUndo = false,
  ): Promise<TResult> {
    if (!options.updateFn) {
      throw new Error('useCrudMutations: updateFn is required for optimisticPatch')
    }

    await queryClient.cancelQueries({ queryKey: [...options.keys.all] })

    const snapshots = captureRecordSnapshots(input.id)
    const optimisticListPatch = (input.optimisticFields ?? input.data) as Partial<TItem>
    const optimisticDetailPatch = (input.optimisticFields ?? input.data) as Record<string, unknown>
    applyCachePatch(input.id, optimisticListPatch, optimisticDetailPatch)

    try {
      const updated = await options.updateFn(input.id, input.data)
      const listPatch = input.mapResultToItem ? input.mapResultToItem(updated) : (updated as unknown as Partial<TItem>)
      applyCachePatch(input.id, listPatch, updated as unknown as Record<string, unknown>)
      void invalidateAll()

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
                    mapResultToItem: input.mapResultToItem,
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
      restoreRecordSnapshots(input.id, snapshots)
      if (!input.suppressErrorToast) {
        emitError(error, Boolean(options.suppressValidationToast))
      }
      throw error
    }
  }

  function scheduleOptimisticPatch(
    input: OptimisticPatchInput<TItem, TPatchPayload, TResult>,
    isUndo = false,
  ): Promise<TResult> {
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
    optimisticPatch: (input: OptimisticPatchInput<TItem, TPatchPayload, TResult>) =>
      scheduleOptimisticPatch(input, false),
    invalidateAll,
  }
}
