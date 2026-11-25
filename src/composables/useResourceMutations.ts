import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import { isApiError } from '@/lib/api-error'

export interface ResourceMutationMessages {
  created?: string
  updated?: string
  deleted?: string
}

function handleMutationError(error: unknown) {
  if (!isApiError(error)) {
    toast.error(error instanceof Error ? error.message : '操作失败')
    return
  }
  if (error.isForbidden || error.isValidationError) {
    return
  }
  toast.error(error.message)
}

export function useResourceMutations<
  TItem,
  TCreatePayload = Partial<TItem>,
  TPatchPayload = Partial<TItem>,
>(options: {
  resource: string
  extraInvalidateKeys?: readonly (readonly unknown[])[]
  createFn?: (payload: TCreatePayload) => Promise<TItem>
  patchFn?: (vars: { id: string; data: TPatchPayload }) => Promise<TItem>
  deleteFn?: (id: string) => Promise<void>
  messages?: ResourceMutationMessages
}) {
  const queryClient = useQueryClient()

  async function invalidateAll() {
    await queryClient.invalidateQueries({ queryKey: [options.resource] })
    await queryClient.invalidateQueries({ queryKey: ['overview'] })
    if (options.extraInvalidateKeys) {
      await Promise.all(
        options.extraInvalidateKeys.map((key) =>
          queryClient.invalidateQueries({ queryKey: [...key] }),
        ),
      )
    }
  }

  const createMutation = useMutation({
    mutationFn: (payload: TCreatePayload) => {
      if (!options.createFn) {
        throw new Error(`createFn not configured for ${options.resource}`)
      }
      return options.createFn(payload)
    },
    onSuccess: async () => {
      await invalidateAll()
      if (options.messages?.created) {
        toast.success(options.messages.created)
      }
    },
    onError: handleMutationError,
  })

  const patchMutation = useMutation({
    mutationFn: (vars: { id: string; data: TPatchPayload }) => {
      if (!options.patchFn) {
        throw new Error(`patchFn not configured for ${options.resource}`)
      }
      return options.patchFn(vars)
    },
    onSuccess: async () => {
      await invalidateAll()
      if (options.messages?.updated) {
        toast.success(options.messages.updated)
      }
    },
    onError: handleMutationError,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => {
      if (!options.deleteFn) {
        throw new Error(`deleteFn not configured for ${options.resource}`)
      }
      return options.deleteFn(id)
    },
    onSuccess: async () => {
      await invalidateAll()
      if (options.messages?.deleted) {
        toast.success(options.messages.deleted)
      }
    },
    onError: handleMutationError,
  })

  return {
    createMutation,
    patchMutation,
    deleteMutation,
    invalidateAll,
  }
}
