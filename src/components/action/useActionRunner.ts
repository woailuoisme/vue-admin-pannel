import { computed, shallowReadonly, shallowRef, type ShallowRef } from 'vue'
import { navigateSafely, tryUseRouter } from '@/router/navigation'
import { resolveActionValue } from './factories'
import type { ActionDef } from './types'

export interface MountedActionState<TContext = unknown> {
  action: ActionDef<TContext>
  context: TContext
}

export function useActionRunner<TContext = void>() {
  const router = tryUseRouter()

  const confirmState = shallowRef<MountedActionState<TContext> | null>(null)
  const modalState = shallowRef<MountedActionState<TContext> | null>(null)
  const pendingKey = shallowRef<string | null>(null)
  const modalInstanceKey = shallowRef(0)

  const isConfirmPending = computed(() =>
    Boolean(confirmState.value && pendingKey.value === confirmState.value.action.key),
  )

  const isModalPending = computed(() => Boolean(modalState.value && pendingKey.value === modalState.value.action.key))

  const confirmOpen = computed({
    get: () => confirmState.value !== null,
    set: (next: boolean) => {
      if (!next && !isConfirmPending.value) {
        confirmState.value = null
      }
    },
  })

  const modalOpen = computed({
    get: () => modalState.value !== null,
    set: (next: boolean) => {
      if (!next && !isModalPending.value) {
        modalState.value = null
      }
    },
  })

  async function executeDirectly(action: ActionDef<TContext>, ctx: TContext, payload?: unknown) {
    if (pendingKey.value) return
    const url = resolveActionValue(action.to, ctx)
    if (url) {
      if (router) {
        await navigateSafely(router, url)
      }
      return
    }
    pendingKey.value = action.key
    try {
      await (payload !== undefined ? action.handler?.(ctx, payload) : action.handler?.(ctx))
    } finally {
      pendingKey.value = null
    }
  }

  async function trigger(action: ActionDef<TContext>, ctx: TContext) {
    if (resolveActionValue(action.disabled, ctx)) return

    if (action.modal) {
      modalInstanceKey.value += 1
      modalState.value = { action, context: ctx }
      return
    }

    if (resolveActionValue(action.requiresConfirmation, ctx)) {
      confirmState.value = { action, context: ctx }
      return
    }

    await executeDirectly(action, ctx)
  }

  async function triggerSafe(action: ActionDef<TContext>, ctx: TContext) {
    try {
      await trigger(action, ctx)
    } catch {
      // Error presentation belongs to the action handler / mutation pipeline
    }
  }

  async function confirmExecute() {
    const mounted = confirmState.value
    if (!mounted || pendingKey.value) return
    try {
      await executeDirectly(mounted.action, mounted.context)
    } finally {
      confirmState.value = null
    }
  }

  async function submitModal(payload?: unknown) {
    const mounted = modalState.value
    if (!mounted || pendingKey.value) return
    await executeDirectly(mounted.action, mounted.context, payload)
    modalState.value = null
  }

  function reset() {
    confirmState.value = null
    modalState.value = null
    pendingKey.value = null
  }

  return {
    pendingKey: shallowReadonly(pendingKey) as Readonly<ShallowRef<string | null>>,
    confirmState: shallowReadonly(confirmState) as Readonly<ShallowRef<MountedActionState<TContext> | null>>,
    modalState: shallowReadonly(modalState) as Readonly<ShallowRef<MountedActionState<TContext> | null>>,
    modalInstanceKey: shallowReadonly(modalInstanceKey) as Readonly<ShallowRef<number>>,
    confirmOpen,
    modalOpen,
    isConfirmPending,
    isModalPending,
    trigger,
    triggerSafe,
    confirmExecute,
    submitModal,
    reset,
  }
}

export type ActionRunner<TContext = void> = ReturnType<typeof useActionRunner<TContext>>
