import { computed, shallowRef } from 'vue'

export function useConfirmDelete<TTarget>(onDelete: (target: TTarget) => Promise<unknown>) {
  const target = shallowRef<TTarget | null>(null)
  const pending = shallowRef(false)

  const isOpen = computed({
    get: () => target.value !== null,
    set: (value: boolean) => {
      if (!value && !pending.value) {
        target.value = null
      }
    },
  })

  function request(item: TTarget) {
    target.value = item
  }

  function cancel() {
    if (!pending.value) {
      target.value = null
    }
  }

  async function confirm() {
    if (!target.value || pending.value) {
      return
    }
    pending.value = true
    try {
      await onDelete(target.value)
    } catch {
      // Mutation errors are surfaced by useResourceMutations / http layer
    } finally {
      pending.value = false
      target.value = null
    }
  }

  return {
    target,
    isOpen,
    pending,
    request,
    cancel,
    confirm,
  }
}
