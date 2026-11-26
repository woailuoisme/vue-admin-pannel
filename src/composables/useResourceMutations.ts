import { toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import { isApiError } from '@/lib/api-error'
import { i18n } from '@/locales'

export interface ResourceMutationMessages {
  created?: string
  updated?: string
  deleted?: string
}

function handleMutationError(error: unknown, suppressValidationToast = false) {
  if (!isApiError(error)) {
    toast.error(error instanceof Error ? error.message : i18n.global.t('actions.operationFailed'))
    return
  }
  if (error.isForbidden || (suppressValidationToast && error.isValidationError)) {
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
  messages?: MaybeRefOrGetter<ResourceMutationMessages>
  /** When mutations only run inside SchemaForm, form maps 422 errors inline without duplicate toast */
  suppressValidationToast?: boolean
}) {
  const queryClient = useQueryClient()

  async function invalidateAll() {
    const targets: (readonly unknown[])[] = [
      [options.resource],
      ...(options.extraInvalidateKeys ?? []),
    ]
    await Promise.all(targets.map((key) => queryClient.invalidateQueries({ queryKey: [...key] })))
  }

  function createResourceMutation<TVariables, TResult>(
    name: string,
    executor: ((variables: TVariables) => Promise<TResult>) | undefined,
    messageKey: keyof ResourceMutationMessages,
  ) {
    return useMutation({
      mutationFn: (variables: TVariables) => {
        if (!executor) {
          throw new Error(`${name} not configured for ${options.resource}`)
        }
        return executor(variables)
      },
      onSuccess: async () => {
        await invalidateAll()
        const msg = toValue(options.messages)?.[messageKey]
        if (msg) {
          toast.success(msg)
        }
      },
      onError: (err) => handleMutationError(err, options.suppressValidationToast),
    })
  }

  const createMutation = createResourceMutation('createFn', options.createFn, 'created')
  const patchMutation = createResourceMutation('patchFn', options.patchFn, 'updated')
  const deleteMutation = createResourceMutation('deleteFn', options.deleteFn, 'deleted')

  return {
    createMutation,
    patchMutation,
    deleteMutation,
    invalidateAll,
  }
}
