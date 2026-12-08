import { computed, defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { usePermissions } from '@/composables/usePermissions'
import { resetMockDatabase } from '@/mocks/db'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import ForbiddenPage from '@/pages/403.vue'
import { appAbility, caslPlugin, resetAbilityRules, updateAbilityRules } from '@/plugins/casl'
import { registerPermissionGuard } from '@/router/permission'
import { useAuthStore } from '@/stores/auth'

const server = setupServer(...handlers)

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  resetAbilityRules()
})
beforeEach(async () => {
  setActivePinia(createPinia())
  resetAuthAndIdempotencyState()
  resetAbilityRules()
  await resetMockDatabase()
})
afterAll(() => server.close())

describe('CASL RBAC/ABAC architecture (plugins/casl, usePermissions, router/permission, MSW)', () => {
  it('returns 401 when unauthenticated and returns exact roles + CASL rules on /v1/permissions and /v1/me/roles', async () => {
    const unauthPerms = await fetch('/v1/permissions')
    const unauthRoles = await fetch('/v1/me/roles')
    expect(unauthPerms.status).toBe(401)
    expect(unauthRoles.status).toBe(401)

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })

    const [permsRes, rolesRes] = await Promise.all([
      fetch('/v1/permissions', {
        headers: { Authorization: `Bearer ${authStore.accessToken}` },
      }),
      fetch('/v1/me/roles', {
        headers: { Authorization: `Bearer ${authStore.accessToken}` },
      }),
    ])

    expect(permsRes.status).toBe(200)
    expect(rolesRes.status).toBe(200)

    const permsJson = (await permsRes.json()) as {
      rules: Array<{ action: unknown; subject: unknown }>
      codes: string[]
    }
    const rolesJson = (await rolesRes.json()) as {
      roles: Array<{ code: string; name: string }>
    }

    expect(rolesJson.roles).toHaveLength(1)
    expect(rolesJson.roles[0]?.code).toBe('viewer')
    expect(permsJson.codes).toContain('products:list')
    expect(permsJson.codes).not.toContain('products:create')
    expect(permsJson.rules[0]?.action).toEqual(['list', 'show'])
  })

  it('syncs CASL ability on signIn/refreshSession and clears on signOut', async () => {
    const authStore = useAuthStore()
    expect(appAbility.can('list', 'products')).toBe(false)

    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })
    expect(authStore.permissionsLoaded).toBe(true)
    expect(authStore.hasRole('viewer')).toBe(true)
    expect(authStore.isAdmin).toBe(false)
    expect(appAbility.can('list', 'products')).toBe(true)
    expect(appAbility.can('create', 'products')).toBe(false)

    await authStore.refreshSession()
    expect(appAbility.can('show', 'orders')).toBe(true)
    expect(appAbility.can('delete', 'orders')).toBe(false)

    await authStore.signOut()
    expect(authStore.permissionsLoaded).toBe(false)
    expect(authStore.roles).toEqual([])
    expect(authStore.permissionCodes).toEqual([])
    expect(appAbility.rules).toEqual([])
    expect(appAbility.can('list', 'products')).toBe(false)

    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    expect(authStore.hasRole('admin')).toBe(true)
    expect(authStore.isAdmin).toBe(true)
    expect(appAbility.can('manage', 'all')).toBe(true)
    expect(appAbility.can('delete', 'users')).toBe(true)
  })

  it('reactively updates usePermissions(), supports record ABAC conditions without mutating source objects, and checks field rules', async () => {
    const DemoProbe = defineComponent({
      setup() {
        const { can, cannot, canField, canAny, canAll } = usePermissions()
        return { can, cannot, canField, canAny, canAll }
      },
      template: `
        <div>
          <span data-test="create">{{ can('create', 'products') ? 'yes' : 'no' }}</span>
          <span data-test="cannot-del">{{ cannot('delete', 'users') ? 'blocked' : 'allowed' }}</span>
        </div>
      `,
    })

    const wrapper = mount(DemoProbe, {
      global: {
        plugins: [caslPlugin],
      },
    })

    expect(wrapper.get('[data-test="create"]').text()).toBe('no')
    expect(wrapper.get('[data-test="cannot-del"]').text()).toBe('blocked')

    updateAbilityRules([
      { action: 'create', subject: 'products' },
      { action: 'edit', subject: 'orders', conditions: { status: 'pending' } },
      { action: 'edit', subject: 'products', fields: ['priceCents'] },
    ])
    await flushPromises()

    expect(wrapper.get('[data-test="create"]').text()).toBe('yes')
    expect(wrapper.vm.canField('edit', 'products', 'priceCents')).toBe(true)
    expect(wrapper.vm.canField('edit', 'products', 'sku')).toBe(false)
    expect(
      wrapper.vm.canAny([
        { action: 'delete', subject: 'users' },
        { action: 'create', subject: 'products' },
      ]),
    ).toBe(true)
    expect(
      wrapper.vm.canAll([
        { action: 'create', subject: 'products' },
        { action: 'delete', subject: 'users' },
      ]),
    ).toBe(false)

    const pendingOrder = Object.freeze({ id: 'ord_1', status: 'pending' })
    const completedOrder = Object.freeze({ id: 'ord_2', status: 'completed' })
    expect(wrapper.vm.can('edit', 'orders', pendingOrder)).toBe(true)
    expect(wrapper.vm.can('edit', 'orders', completedOrder)).toBe(false)
    expect('__caslSubjectType__' in pendingOrder).toBe(false)

    wrapper.unmount()
  })

  it('reactively updates usePermissions() across viewer/admin signIn and signOut transitions', async () => {
    let perms!: ReturnType<typeof usePermissions>
    const Probe = defineComponent({
      setup() {
        perms = usePermissions()
        return () => null
      },
    })

    const wrapper = mount(Probe, {
      global: {
        plugins: [caslPlugin],
      },
    })

    const authStore = useAuthStore()
    const reactiveCanCreate = computed(() => perms.can('create', 'categories'))
    expect(reactiveCanCreate.value).toBe(false)

    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })
    expect(perms.can('list', 'categories')).toBe(true)
    expect(perms.can('show', 'categories')).toBe(true)
    expect(perms.can('create', 'categories')).toBe(false)
    expect(perms.can('delete', 'categories')).toBe(false)
    expect(reactiveCanCreate.value).toBe(false)

    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    expect(perms.can('create', 'categories')).toBe(true)
    expect(perms.can('delete', 'categories')).toBe(true)
    expect(reactiveCanCreate.value).toBe(true)

    await authStore.signOut()
    expect(reactiveCanCreate.value).toBe(false)

    wrapper.unmount()
  })

  it('enforces meta.permission & meta.roles in permission route guard and renders 403 page', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div>Overview</div>' } },
        { path: '/login', component: { template: '<div>Login</div>' }, meta: { public: true } },
        { path: '/403', component: ForbiddenPage },
        {
          path: '/products',
          component: { template: '<div>Products</div>' },
          meta: { permission: { action: 'list', subject: 'products' } },
        },
        {
          path: '/users/create',
          component: { template: '<div>Create User</div>' },
          meta: { permission: { action: 'create', subject: 'users' } },
        },
        {
          path: '/admin-audit',
          component: { template: '<div>Audit</div>' },
          meta: { roles: ['admin'] },
        },
      ],
    })

    registerPermissionGuard(router, appAbility)

    // Unauthenticated access redirects to /login
    await router.push('/products')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.redirect).toBe('/products')

    // Viewer can visit /products (list permission), but is redirected to /403 on write/admin routes
    const authStore = useAuthStore()
    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })

    await router.push('/products')
    expect(router.currentRoute.value.path).toBe('/products')

    await router.push('/users/create')
    expect(router.currentRoute.value.path).toBe('/403')
    expect(router.currentRoute.value.query.from).toBe('/users/create')

    await router.push('/admin-audit')
    expect(router.currentRoute.value.path).toBe('/403')

    // Mount 403 page and verify i18n content + home button
    const forbiddenWrapper = mount(ForbiddenPage, {
      global: {
        plugins: [router],
      },
    })
    expect(forbiddenWrapper.text()).toContain('403 无权访问')
    expect(forbiddenWrapper.text()).toContain('返回概览首页')
    forbiddenWrapper.unmount()

    // Admin can visit both /users/create and /admin-audit
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    await router.push('/users/create')
    expect(router.currentRoute.value.path).toBe('/users/create')
    await router.push('/admin-audit')
    expect(router.currentRoute.value.path).toBe('/admin-audit')
  })

  it('supports hasRole/hasAnyRole, hides raw ability, enforces meta any/all, and fails closed on syncAuthorization error', async () => {
    const authStore = useAuthStore()
    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })

    let perms!: ReturnType<typeof usePermissions>
    const Probe = defineComponent({
      setup() {
        perms = usePermissions()
        return () => null
      },
    })
    const wrapper = mount(Probe, { global: { plugins: [caslPlugin] } })
    expect('ability' in perms).toBe(false)
    expect(perms.hasRole('viewer')).toBe(true)
    expect(perms.hasAnyRole(['admin', 'viewer'])).toBe(true)
    expect(perms.hasAnyRole(['admin'])).toBe(false)
    wrapper.unmount()

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { template: '<div />' } },
        { path: '/login', component: { template: '<div />' }, meta: { public: true } },
        { path: '/otp-login', component: { template: '<div />' }, meta: { public: true } },
        { path: '/forgot-password', component: { template: '<div />' }, meta: { public: true } },
        { path: '/403', component: ForbiddenPage },
        {
          path: '/combo-any',
          component: { template: '<div />' },
          meta: {
            permission: {
              any: [
                { action: 'delete', subject: 'users' },
                { action: 'list', subject: 'products' },
              ],
            },
          },
        },
        {
          path: '/combo-all',
          component: { template: '<div />' },
          meta: {
            permission: {
              all: [
                { action: 'list', subject: 'products' },
                { action: 'delete', subject: 'users' },
              ],
            },
          },
        },
      ],
    })
    registerPermissionGuard(router, appAbility)

    await router.push('/combo-any')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/combo-any')

    await router.push('/combo-all')
    expect(router.currentRoute.value.path).toBe('/403')

    // Authenticated visit to /login or /otp-login honors safe internal redirect and rejects protocol-relative URLs
    await router.push('/login?redirect=/combo-any')
    expect(router.currentRoute.value.path).toBe('/combo-any')
    await router.push('/otp-login?redirect=/combo-any')
    expect(router.currentRoute.value.path).toBe('/combo-any')
    await router.push('/login?redirect=//evil.example.com')
    expect(router.currentRoute.value.path).toBe('/')
    await router.push('/forgot-password')
    expect(router.currentRoute.value.path).toBe('/forgot-password')

    // Failing /v1/permissions records permissionsError and fails closed (empty ability)
    server.use(
      http.get('/v1/permissions', () => HttpResponse.json({ message: 'Permissions unavailable' }, { status: 500 })),
    )
    await authStore.signOut()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    expect(authStore.permissionsLoaded).toBe(false)
    expect(authStore.permissionsError).toBeTruthy()
    expect(appAbility.can('manage', 'all')).toBe(false)
  })
})
