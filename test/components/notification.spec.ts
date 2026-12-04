import { Star } from '@lucide/vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  clearInboxNotifications,
  NotificationBell,
  notify,
  pushInboxNotification,
  registerNotificationProvider,
  resetInboxNotifications,
  resetNotificationPreferences,
  setNotificationPreference,
  useNotificationCenter,
} from '@/components/notification'
import { i18n } from '@/locales'

const { mockToastSuccess, mockToastInfo, mockToastWarning, mockToastError, mockToastCustom, mockToastDismiss } =
  vi.hoisted(() => ({
    mockToastSuccess: vi.fn<(...args: unknown[]) => unknown>(),
    mockToastInfo: vi.fn<(...args: unknown[]) => unknown>(),
    mockToastWarning: vi.fn<(...args: unknown[]) => unknown>(),
    mockToastError: vi.fn<(...args: unknown[]) => unknown>(),
    mockToastCustom: vi.fn<(...args: unknown[]) => unknown>(),
    mockToastDismiss: vi.fn<(...args: unknown[]) => unknown>(),
  }))

vi.mock('vue-sonner', () => ({
  toast: {
    success: mockToastSuccess,
    info: mockToastInfo,
    warning: mockToastWarning,
    error: mockToastError,
    custom: mockToastCustom,
    promise: vi.fn<(...args: unknown[]) => unknown>(),
    dismiss: mockToastDismiss,
  },
}))

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/orders', component: { template: '<div />' } },
      { path: '/products', component: { template: '<div />' } },
    ],
  })
}

describe('Filament 5 Notification Engine (src/components/notification)', () => {
  beforeEach(() => {
    localStorage.clear()
    resetNotificationPreferences()
    resetInboxNotifications(true)
    mockToastSuccess.mockReset()
    mockToastInfo.mockReset()
    mockToastWarning.mockReset()
    mockToastError.mockReset()
    mockToastCustom.mockReset()
    mockToastDismiss.mockReset()
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('supports fluent builder, shorthands, rich cards, and silent inbox mode', () => {
    notify.error('保存失败')
    expect(mockToastError).toHaveBeenCalledWith('保存失败')

    const onUndo = vi.fn<() => void>()
    notify().title('状态已更新').success().action({ label: '撤销', onClick: onUndo }).send()
    expect(mockToastSuccess).toHaveBeenCalledTimes(1)
    const undoOpts = mockToastSuccess.mock.calls[0]?.[1] as {
      action?: { label: string; onClick: () => void }
    }
    undoOpts.action?.onClick()
    expect(onUndo).toHaveBeenCalledTimes(1)

    // Custom icon / multiple actions trigger NotificationToastCard via toast.custom
    notify()
      .id('batch-1')
      .title('导出任务完成')
      .body('共导出 120 条订单')
      .icon(Star)
      .persistent()
      .actions([
        { label: '查看订单', to: '/orders' },
        { label: '忽略', variant: 'ghost' },
      ])
      .send({ inbox: true })

    expect(mockToastCustom).toHaveBeenCalledTimes(1)
    const customOpts = mockToastCustom.mock.calls[0]?.[1] as {
      id?: string
      duration?: number
    }
    expect(customOpts.id).toBe('batch-1')
    expect(customOpts.duration).toBe(Infinity)

    const { notifications } = useNotificationCenter()
    expect(notifications.value[0]?.id).toBe('batch-1')
    expect(notifications.value[0]?.actions?.map((a) => a.label)).toEqual(['查看订单'])

    // Silent inbox write does not fire Sonner toast
    notify().id('silent-1').title('后台归档').info().sendToInbox()
    expect(mockToastInfo).not.toHaveBeenCalled()
    expect(notifications.value[0]?.id).toBe('silent-1')

    // Disabling toastEnabled suppresses toast popup while retaining inbox archival
    setNotificationPreference('toastEnabled', false)
    notify().id('pref-muted-1').title('静音提醒').success().send({ inbox: true })
    expect(mockToastSuccess).toHaveBeenCalledTimes(1)
    expect(notifications.value[0]?.id).toBe('pref-muted-1')
  })

  it('tracks unread count, deduplicates by id, and persists state in localStorage', () => {
    const center = useNotificationCenter()
    expect(center.notifications.value).toHaveLength(3)
    expect(center.unreadCount.value).toBe(2)

    pushInboxNotification({ id: 'custom-1', title: '首次推送', status: 'warning' })
    expect(center.notifications.value).toHaveLength(4)
    expect(center.unreadCount.value).toBe(3)

    // Deduplicate same id
    pushInboxNotification({ id: 'custom-1', title: '更新后标题', status: 'danger' })
    expect(center.notifications.value).toHaveLength(4)
    expect(center.notifications.value[0]?.title).toBe('更新后标题')

    center.markAsRead('custom-1')
    expect(center.unreadCount.value).toBe(2)

    center.markAsUnread('custom-1')
    expect(center.unreadCount.value).toBe(3)

    center.markAllAsRead()
    expect(center.unreadCount.value).toBe(0)

    center.remove('custom-1')
    expect(center.notifications.value).toHaveLength(3)

    clearInboxNotifications()
    expect(center.notifications.value).toHaveLength(0)
    expect(localStorage.getItem('vue-admin:notifications:v1')).toBe('[]')
  })

  it('renders NotificationBell badge, opens drawer, navigates on action, and clears inbox', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const wrapper = mount(NotificationBell, {
      attachTo: document.body,
      global: {
        plugins: [i18n, router],
      },
    })

    expect(wrapper.text()).toContain('2')

    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain('通知中心')
    expect(document.body.textContent).toContain('新订单待处理')

    // Filter by Unread toggle
    const unreadBtn = Array.from(document.body.querySelectorAll('button')).find((el) =>
      el.textContent?.includes('未读'),
    ) as HTMLElement | undefined
    expect(unreadBtn).toBeTruthy()
    unreadBtn!.click()
    await flushPromises()
    expect(document.body.textContent).not.toContain('欢迎使用通知中心')

    // Click inline route action button -> marks read and navigates
    const viewOrderBtn = Array.from(document.body.querySelectorAll('button')).find((el) =>
      el.textContent?.includes('查看订单'),
    )
    expect(viewOrderBtn).toBeTruthy()
    viewOrderBtn!.click()
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/orders')
    expect(useNotificationCenter().unreadCount.value).toBe(1)

    // Re-open, mark all read, then clear
    await wrapper.find('button').trigger('click')
    await flushPromises()

    const markAllBtn = Array.from(document.body.querySelectorAll('button')).find((el) =>
      el.textContent?.includes('全部已读'),
    )
    markAllBtn!.click()
    await flushPromises()
    expect(useNotificationCenter().unreadCount.value).toBe(0)

    const clearBtn = Array.from(document.body.querySelectorAll('button')).find((el) => el.textContent?.includes('清空'))
    clearBtn!.click()
    await flushPromises()
    expect(document.body.textContent).toContain('全部已读')

    wrapper.unmount()
  })

  it('drops stale provider sync results if a local inbox mutation occurred while fetching', async () => {
    let resolveFetch!: (items: []) => void
    const fetchList = vi.fn<() => Promise<[]>>(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )
    try {
      registerNotificationProvider({ fetchList })

      await flushPromises()
      pushInboxNotification({ id: 'local-new', title: '并发本地通知' })

      resolveFetch([])
      await flushPromises()

      const { notifications } = useNotificationCenter()
      expect(notifications.value.some((n) => n.id === 'local-new')).toBe(true)
    } finally {
      registerNotificationProvider(null)
    }
  })
})
