import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePwaUpdate } from '@/composables/usePwaUpdate'
import { m } from '@/paraglide/messages'

const { mockNeedRefresh, mockRegisteredOptions, mockUpdateServiceWorker, mockNotifyInfo } = vi.hoisted(() => ({
  mockNeedRefresh: { value: null as ReturnType<typeof ref<boolean>> | null },
  mockRegisteredOptions: { value: null as RegisterSWOptions | null },
  mockUpdateServiceWorker: vi.fn<(reloadPage?: boolean) => Promise<void>>(async () => {}),
  mockNotifyInfo: vi.fn<(title: string, options?: Record<string, unknown>) => string>(() => 'pwa-update-available'),
}))

vi.mock('virtual:pwa-register/vue', () => ({
  useRegisterSW: (options: RegisterSWOptions = {}) => {
    const needRefresh = ref(false)
    mockNeedRefresh.value = needRefresh
    mockRegisteredOptions.value = options
    return {
      needRefresh,
      offlineReady: ref(false),
      updateServiceWorker: mockUpdateServiceWorker,
    }
  },
}))

vi.mock('@/components/notification', () => ({
  notify: {
    info: mockNotifyInfo,
  },
}))

describe('usePwaUpdate', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('dispatches a persistent prompt notification with body/action and checks SW updates on visibility change', async () => {
    const Host = defineComponent({
      setup() {
        usePwaUpdate()
        return () => h('div')
      },
    })

    const wrapper = mount(Host)
    expect(mockNotifyInfo).not.toHaveBeenCalled()

    const registrationUpdateSpy = vi.fn<() => Promise<void>>(async () => {})
    mockRegisteredOptions.value?.onRegisteredSW?.('/sw.js', {
      update: registrationUpdateSpy,
    } as unknown as ServiceWorkerRegistration)

    mockNeedRefresh.value!.value = true
    await nextTick()

    expect(mockNotifyInfo).toHaveBeenCalledTimes(1)
    const [title, options] = mockNotifyInfo.mock.calls[0]!
    expect(title).toBe(m.pwa_update_available_title())
    expect(options?.id).toBe('pwa-update-available')
    expect(options?.body).toBe(m.pwa_update_available_desc())
    expect(options?.persistent).toBe(true)

    const actions = options?.actions as Array<{ label: string; onClick: () => Promise<void> }>
    expect(actions).toHaveLength(1)
    expect(actions[0]!.label).toBe(m.pwa_update_refresh_action())

    await actions[0]!.onClick()
    expect(mockUpdateServiceWorker).toHaveBeenCalledWith(true)

    // Verify visibilitychange updates SW only after throttle window and cleans up on scope dispose
    vi.useFakeTimers()
    vi.advanceTimersByTime(5 * 60 * 1000 + 10)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(registrationUpdateSpy).toHaveBeenCalledTimes(1)

    wrapper.unmount()
    vi.advanceTimersByTime(5 * 60 * 1000 + 10)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(registrationUpdateSpy).toHaveBeenCalledTimes(1)
  })
})
