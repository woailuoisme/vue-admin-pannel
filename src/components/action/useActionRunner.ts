import { computed, inject, shallowReadonly, shallowRef, type ShallowRef } from 'vue'
import { routerKey } from 'vue-router'
import type { FormValues } from '@/components/form'
import { resolveActionValue, type Action } from './builders'
import type { ActionConfig } from './types'

export interface MountedActionState<TContext = unknown> {
  action: ActionConfig<TContext>
  context: TContext
}

export function useActionRunner<TContext = void>() {
  const router = inject(routerKey, null)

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

  async function executeDirectly(action: ActionConfig<TContext>, ctx: TContext, formValues?: FormValues) {
    if (pendingKey.value) return
    pendingKey.value = action.key
    try {
      await (formValues !== undefined ? action.handler?.(ctx, formValues) : action.handler?.(ctx))
    } finally {
      pendingKey.value = null
    }
  }

  async function trigger(actionOrConfig: Action<TContext> | ActionConfig<TContext>, ctx: TContext) {
    const action =
      typeof (actionOrConfig as Action<TContext>).toConfig === 'function'
        ? (actionOrConfig as Action<TContext>).toConfig()
        : (actionOrConfig as ActionConfig<TContext>)
    if (resolveActionValue(action.disabled, ctx)) return

    const url = resolveActionValue(action.to, ctx)
    if (url) {
      if (router) {
        await router.push(url)
      }
      return
    }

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

  async function triggerSafe(actionOrConfig: Action<TContext> | ActionConfig<TContext>, ctx: TContext) {
    try {
      await trigger(actionOrConfig, ctx)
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

  async function submitModal(values: FormValues) {
    const mounted = modalState.value
    if (!mounted || pendingKey.value) return
    await executeDirectly(mounted.action, mounted.context, values)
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
