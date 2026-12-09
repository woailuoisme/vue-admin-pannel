import { inject, onScopeDispose, provide, type InjectionKey, type Ref } from 'vue'

export interface FormOverlayController {
  isSubmitting: Readonly<Ref<boolean>>
  isDirty: Readonly<Ref<boolean>>
  hasActiveUploads: Readonly<Ref<boolean>>
  hasWizard: Readonly<Ref<boolean>>
  submit: () => Promise<void>
  reset: () => void
}

interface FormOverlayHost {
  register: (controller: FormOverlayController) => () => void
}

const FORM_OVERLAY_HOST_KEY: InjectionKey<FormOverlayHost> = Symbol('FormOverlayHost')

export function provideFormOverlayHost(onRegister: (controller: FormOverlayController | null) => void) {
  let activeController: FormOverlayController | null = null

  provide(FORM_OVERLAY_HOST_KEY, {
    register(controller) {
      activeController = controller
      onRegister(controller)
      return () => {
        if (activeController === controller) {
          activeController = null
          onRegister(null)
        }
      }
    },
  })
}

export function useFormOverlayRegistration(controller: FormOverlayController): void {
  const host = inject(FORM_OVERLAY_HOST_KEY, null)
  if (!host) return
  const unregister = host.register(controller)
  onScopeDispose(unregister)
}
