import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { setupServer } from 'msw/node'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'vue-sonner'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AppSidebarUserMenu, useAppNavigation } from '@/components/layout'
import {
  NotificationDrawer,
  notify,
  resetInboxNotifications,
  useNotificationCenter,
  useNotificationPreferences,
} from '@/components/notification'
import { SidebarProvider } from '@/components/ui/sidebar'
import NotificationsPageView from '@/features/notifications/NotificationsPageView.vue'
import ProfilePageView from '@/features/profile/ProfilePageView.vue'
import { isApiError } from '@/lib/api-error'
import { currentLocale } from '@/locales'
import { resetMockDatabase } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { wireAuthRuntime } from '@/plugins/auth-runtime'
import { useAuthStore } from '@/stores/auth'
import { m } from '@/paraglide/messages'

const server = setupServer(...handlers)
let teardownAuthRuntime: (() => void) | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/orders', component: { template: '<div />' } },
      { path: '/products', component: { template: '<div />' } },
      { path: '/profile', component: { template: '<div />' } },
      { path: '/notifications', component: { template: '<div />' } },
      { path: '/login', component: { template: '<div />' } },
    ],
  })
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
})

beforeEach(async () => {
  setActivePinia(createPinia())
  teardownAuthRuntime = wireAuthRuntime({ authStore: useAuthStore() })
  resetAuthAndIdempotencyState()
  resetInboxNotifications(true)
  useNotificationPreferences().resetPreferences()
  await resetMockDatabase()
})

afterEach(() => {
  teardownAuthRuntime?.()
  teardownAuthRuntime = null
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})

describe('Profile & Notifications pages', () => {
  it('supports self-service profile update (including viewer) and password change in MSW + authStore', async () => {
    const authStore = useAuthStore()
    await authStore.signIn({
      email: 'viewer@example.com',
      password: 'Viewer123!',
    })

    // Duplicate email rejected with 422 field error
    await expect(
      authStore.updateProfile({
        name: 'Updated Viewer',
        email: 'admin@example.com',
      }),
    ).rejects.toSatisfy((error) => {
      return isApiError(error) && error.status === 422 && Boolean(error.errors?.email?.length)
    })

    // Viewer can update own profile
    const updated = await authStore.updateProfile({
      name: '陈明远（已更新）',
      email: 'viewer.updated@example.com',
    })
    expect(updated.name).toBe('陈明远（已更新）')
    expect(authStore.user?.email).toBe('viewer.updated@example.com')

    // Wrong current password rejected with 422
    await expect(
      authStore.changePassword({
        currentPassword: 'WrongPassword!',
        newPassword: 'NewViewer123!',
      }),
    ).rejects.toSatisfy((error) => {
      return isApiError(error) && error.status === 422 && Boolean(error.errors?.currentPassword?.length)
    })

    // Identical new password rejected with 422
    await expect(
      authStore.changePassword({
        currentPassword: 'Viewer123!',
        newPassword: 'Viewer123!',
      }),
    ).rejects.toSatisfy((error) => {
      return isApiError(error) && error.status === 422 && Boolean(error.errors?.newPassword?.length)
    })

    // Valid password change succeeds and works for next login
    await authStore.changePassword({
      currentPassword: 'Viewer123!',
      newPassword: 'NewViewer123!',
    })
    await authStore.signOut()
    const relogged = await authStore.signIn({
      email: 'viewer.updated@example.com',
      password: 'NewViewer123!',
    })
    expect(relogged.id).toBe('usr_02')
  })

  it('renders ProfilePageView, saves profile updates, changes password into inbox, and switches locale', async () => {
    const authStore = useAuthStore()
    await authStore.signIn({
      email: 'admin@example.com',
      password: 'Admin123!',
    })

    const router = createTestRouter()
    await router.push('/profile')
    await router.isReady()

    const wrapper = mount(ProfilePageView, {
      attachTo: document.body,
      global: {
        plugins: [router],
      },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('林知夏 (Admin)')
    expect(wrapper.text()).toContain('admin@example.com')

    // Update name in General tab
    const nameInput = wrapper.find('[id$="-name"]')
    expect(nameInput.exists()).toBe(true)
    await nameInput.setValue('林知夏 · 管理员')
    await flushPromises()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    await vi.waitFor(() => {
      expect(authStore.user?.name).toBe('林知夏 · 管理员')
      expect(wrapper.text()).toContain('林知夏 · 管理员')
    })

    // Switch to Security tab & change password
    const securityTab = wrapper.findAll('[role="tab"]').find((el) => el.text().includes('账号安全'))
    expect(securityTab).toBeTruthy()
    securityTab!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flushPromises()

    await wrapper.find('[id$="-currentPassword"]').setValue('Admin123!')
    await wrapper.find('[id$="-newPassword"]').setValue('Admin456!')
    await wrapper.find('[id$="-confirmPassword"]').setValue('Admin456!')
    await flushPromises()
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    await vi.waitFor(() => {
      const center = useNotificationCenter()
      expect(center.notifications.value[0]?.title).toBe('登录密码已更新')
    })

    // Switch to Preferences tab & switch language to English
    const prefTab = wrapper.findAll('[role="tab"]').find((el) => el.text().includes('外观与偏好'))
    expect(prefTab).toBeTruthy()
    prefTab!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flushPromises()

    const enBtn = wrapper.findAll('button').find((el) => el.text().includes('English'))
    expect(enBtn).toBeTruthy()
    await enBtn!.trigger('click')
    await flushPromises()

    expect(currentLocale.value).toBe('en-US')
    expect(wrapper.text()).toContain('Appearance & Language')

    // Verify reactive Zod validation updates after locale change
    const generalTabEn = wrapper.findAll('[role="tab"]').find((el) => el.text().includes('General'))
    expect(generalTabEn).toBeTruthy()
    generalTabEn!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flushPromises()

    await wrapper.find('[id$="-name"]').setValue('A')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Name must be at least 2 characters')
    })

    wrapper.unmount()
  })

  it('guards dirty ProfilePageView tab switches with ConfirmDialog and uses single floating UnsavedChangesBar', async () => {
    const authStore = useAuthStore()
    await authStore.signIn({
      email: 'admin@example.com',
      password: 'Admin123!',
    })

    const router = createTestRouter()
    await router.push('/profile')
    await router.isReady()

    const wrapper = mount(ProfilePageView, {
      attachTo: document.body,
      global: { plugins: [router] },
    })
    await flushPromises()

    // Before editing, hideSubmitFooter prevents inline save button from rendering
    expect(wrapper.findAll('button[type="submit"]')).toHaveLength(0)

    await wrapper.find('[id$="-name"]').setValue('Unsaved Admin Name')
    await flushPromises()
    expect(document.body.querySelector('[data-slot="unsaved-changes-bar"]')).not.toBeNull()

    const securityTab = wrapper.findAll('[role="tab"]').find((el) => el.text().includes('账号安全'))
    expect(securityTab).toBeTruthy()

    securityTab!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flushPromises()

    const alertDialog = document.body.querySelector('[role="alertdialog"]')
    expect(alertDialog).not.toBeNull()
    const cancelBtn = Array.from(alertDialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(m.actions_cancel()),
    )
    expect(cancelBtn).toBeDefined()
    cancelBtn!.click()
    await flushPromises()
    expect((wrapper.find('[id$="-name"]').element as HTMLInputElement).value).toBe('Unsaved Admin Name')

    securityTab!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flushPromises()
    const confirmAlertDialog = document.body.querySelector('[role="alertdialog"]')
    const discardBtn = Array.from(confirmAlertDialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(m.form_discard_changes()),
    )
    expect(discardBtn).toBeDefined()
    discardBtn!.click()
    await flushPromises()
    expect(wrapper.find('[id$="-currentPassword"]').exists()).toBe(true)

    wrapper.unmount()
  })

  it('filters notifications with debounced search, batch-updates read/delete, and persists preferences', async () => {
    vi.useFakeTimers()
    const router = createTestRouter()
    await router.push('/notifications')
    await router.isReady()

    const wrapper = mount(NotificationsPageView, {
      attachTo: document.body,
      global: {
        plugins: [router],
      },
    })
    await flushPromises()

    // Status filter: warning
    const warningBtn = wrapper.findAll('button').find((b) => b.text() === '警告')
    expect(warningBtn).toBeTruthy()
    await warningBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('低库存商品预警')
    expect(wrapper.text()).not.toContain('新订单待处理')

    // Reset back to all statuses
    const allStatusBtn = wrapper.findAll('button').find((b) => b.text() === '全部状态')
    await allStatusBtn!.trigger('click')
    await flushPromises()

    // Debounced search
    const searchInput = wrapper.find('input[placeholder*="搜索通知"]')
    await searchInput.setValue('ORD-2026-001')
    await vi.advanceTimersByTimeAsync(220)
    await flushPromises()

    expect(wrapper.text()).toContain('新订单待处理')
    expect(wrapper.text()).not.toContain('低库存商品预警')

    // Batch select visible and mark read
    const selectAllCheckbox = wrapper.find('[aria-label="全选当前结果"]')
    expect(selectAllCheckbox.exists()).toBe(true)
    await selectAllCheckbox.trigger('click')
    await flushPromises()

    const bulkReadBtn = wrapper.findAll('button').find((b) => b.text().includes('批量标为已读'))
    expect(bulkReadBtn).toBeTruthy()
    await bulkReadBtn!.trigger('click')
    await flushPromises()

    expect(useNotificationCenter().unreadCount.value).toBe(1)

    // Clear search and ensure pending debounced search is cancelled
    const clearSearchBtn = wrapper.find('[aria-label="清空搜索"]')
    await clearSearchBtn.trigger('click')
    await flushPromises()

    await searchInput.setValue('__WILL_BE_CANCELLED__')
    await wrapper.find('[aria-label="清空搜索"]').trigger('click')
    await vi.advanceTimersByTimeAsync(250)
    await flushPromises()
    expect(wrapper.text()).toContain('新订单待处理')

    // Click sendTest -> pushes new unread notification
    const testBtn = wrapper.findAll('button').find((b) => b.text().includes('发送测试通知'))
    expect(testBtn).toBeTruthy()
    await testBtn!.trigger('click')
    await flushPromises()
    expect(useNotificationCenter().unreadCount.value).toBe(2)

    // Switch to Preferences tab & toggle Orders switch
    const prefsTab = wrapper.findAll('[role="tab"]').find((el) => el.text().includes('通知偏好设置'))
    expect(prefsTab).toBeTruthy()
    prefsTab!.element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    await flushPromises()

    const ordersSwitch = wrapper.find('[aria-label="订单与履约提醒"]')
    expect(ordersSwitch.exists()).toBe(true)
    await ordersSwitch.trigger('click')
    await flushPromises()

    const savedRaw = localStorage.getItem('vue-admin:notification-prefs:v1')
    expect(savedRaw).toBeTruthy()
    expect(JSON.parse(savedRaw!).orders).toBe(false)

    const resetPrefsBtn = wrapper.findAll('button').find((b) => b.text().includes('恢复默认'))
    await resetPrefsBtn!.trigger('click')
    await flushPromises()
    expect(useNotificationPreferences().preferences.value.orders).toBe(true)

    wrapper.unmount()
  })

  it('wires NotificationDrawer viewAll, AppSidebarUserMenu links, and non-sidebar useAppNavigation routes', async () => {
    const router = createTestRouter()
    await router.push('/profile')
    await router.isReady()

    // 1. Verify useAppNavigation keeps /profile and /notifications out of sidebar groups while resolving titles
    let navResult: ReturnType<typeof useAppNavigation> | null = null
    const NavProbe = {
      template: '<div />',
      setup() {
        navResult = useAppNavigation()
        return {}
      },
    }
    const navWrapper = mount(NavProbe, {
      global: {
        plugins: [router],
      },
    })
    expect(navResult!.navGroups.value.flatMap((g) => g.items).some((i) => i.to === '/profile')).toBe(false)
    expect(navResult!.allNavItems.value.some((i) => i.to === '/profile')).toBe(true)
    expect(navResult!.allNavItems.value.some((i) => i.to === '/notifications')).toBe(true)
    expect(navResult!.activeSectionTitle.value).toBe('个人信息')
    navWrapper.unmount()

    // 2. NotificationDrawer viewAll navigates to /notifications and closes drawer
    const drawerOpenUpdates: boolean[] = []
    const drawerWrapper = mount(NotificationDrawer, {
      props: {
        open: true,
        'onUpdate:open': (val: boolean) => drawerOpenUpdates.push(val),
      },
      attachTo: document.body,
      global: {
        plugins: [router],
      },
    })
    await flushPromises()

    const viewAllBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('查看全部通知'),
    )
    expect(viewAllBtn).toBeTruthy()
    viewAllBtn!.click()
    await flushPromises()

    expect(drawerOpenUpdates).toContain(false)
    expect(router.currentRoute.value.path).toBe('/notifications')
    drawerWrapper.unmount()

    // 3. AppSidebarUserMenu exposes /profile & /notifications with unread badge
    const authStore = useAuthStore()
    authStore.user = {
      id: 'usr_01',
      name: 'Alice Admin',
      email: 'alice@example.com',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00Z',
    }
    const userMenuWrapper = mount(
      {
        components: { SidebarProvider, AppSidebarUserMenu },
        template: '<SidebarProvider><AppSidebarUserMenu /></SidebarProvider>',
      },
      {
        attachTo: document.body,
        global: {
          plugins: [router, [VueQueryPlugin, { queryClient: new QueryClient() }]],
        },
      },
    )
    await userMenuWrapper.find('[data-sidebar="menu-button"]').trigger('click')
    await flushPromises()

    const menuItems = Array.from(document.body.querySelectorAll('[role="menuitem"]'))
    const profileItem = menuItems.find((el) => el.textContent?.includes('个人信息')) as HTMLElement | undefined
    const notificationsItem = menuItems.find((el) => el.textContent?.includes('消息通知')) as HTMLElement | undefined
    expect(profileItem).toBeTruthy()
    expect(notificationsItem).toBeTruthy()
    expect(notificationsItem!.textContent).toContain('2')

    profileItem!.click()
    await vi.waitFor(() => {
      expect(router.currentRoute.value.path).toBe('/profile')
    })

    userMenuWrapper.unmount()
  })

  it('suppresses Toast popups for muted categories while still persisting { inbox: true } notifications', () => {
    const prefs = useNotificationPreferences()
    const center = useNotificationCenter()
    prefs.setPreference('system', false)

    const toastInfoSpy = vi.spyOn(toast, 'info').mockImplementation(() => '')
    try {
      const id = notify.info('静音系统提醒', { category: 'system', inbox: true })
      expect(toastInfoSpy).not.toHaveBeenCalled()
      expect(center.notifications.value.some((n) => n.id === id && n.title === '静音系统提醒')).toBe(true)
    } finally {
      toastInfoSpy.mockRestore()
      prefs.resetPreferences()
    }
  })
})
