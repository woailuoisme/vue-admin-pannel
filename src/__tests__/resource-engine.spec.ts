import { defineComponent, h } from 'vue'
import { FolderTree, Package } from '@lucide/vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { z } from 'zod'
import { defineAction } from '@/components/action'
import { formGrid, textInput } from '@/components/form'
import { textEntry } from '@/components/infolist'
import {
  createResourcePlugin,
  createRestDataProvider,
  defineResource,
  ResourceListPage,
  ResourceShowPage,
  useCan,
  useResourceNavigation,
  type DataProvider,
  type RestHttpClient,
} from '@/components/resource'
import { customColumn, textColumn } from '@/components/table'
import { usersResource } from '@/features/users/resource'
import type { ListQueryParams, PaginatedResponse } from '@/lib/api-types'
import { i18n } from '@/locales'

interface DemoItem {
  id: string
  name: string
  status: 'draft' | 'active'
}

function createMemoryTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/widgets', component: { template: '<div />' } },
      { path: '/widgets/:id', component: { template: '<div />' } },
      { path: '/secret', component: { template: '<div />' } },
    ],
  })
}

function wrapDataProvider(spies: {
  getList?: (
    resource: string,
    params: ListQueryParams,
    signal?: AbortSignal,
  ) => Promise<PaginatedResponse<unknown>>
  getOne?: (resource: string, id: string, signal?: AbortSignal) => Promise<unknown>
  create?: (resource: string, payload: unknown) => Promise<unknown>
  update?: (resource: string, id: string, data: unknown) => Promise<unknown>
  deleteOne?: (resource: string, id: string) => Promise<void>
}): DataProvider {
  return {
    getList: (resource, params, signal) =>
      (spies.getList?.(resource, params, signal) ??
        Promise.resolve({
          items: [],
          meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 },
        })) as Promise<PaginatedResponse<never>>,
    getOne: (resource, id, signal) =>
      (spies.getOne?.(resource, id, signal) ?? Promise.resolve({})) as Promise<never>,
    create: (resource, payload) =>
      (spies.create?.(resource, payload) ?? Promise.resolve({})) as Promise<never>,
    update: (resource, id, data) =>
      (spies.update?.(resource, id, data) ?? Promise.resolve({})) as Promise<never>,
    deleteOne: (resource, id) => spies.deleteOne?.(resource, id) ?? Promise.resolve(),
  }
}

function createDemoResource(prefetchOnRowHover = false) {
  return defineResource<
    DemoItem,
    DemoItem,
    { name: string },
    { status: 'draft' | 'active' },
    { name: string }
  >({
    name: 'widgets',
    meta: {
      groupKey: 'catalog',
      group: () => '目录',
      groupOrder: 10,
      order: 10,
      icon: Package,
      label: () => '组件',
      title: () => '组件管理',
      description: () => '管理测试组件',
      createLabel: () => '新建组件',
      searchPlaceholder: () => '搜索组件',
    },
    table: {
      prefetchOnRowHover,
      columns: () => [
        textColumn<DemoItem, string>({
          accessorKey: 'name',
          header: '名称',
        }),
      ],
      bulkActions: ({ helpers }) => [
        {
          key: 'delete',
          label: '批量删除',
          handler: async (ids) => {
            await helpers.runBulk('delete', ids, (id) =>
              helpers.dataProvider.deleteOne('widgets', id),
            )
          },
        },
      ],
    },
    form: {
      presentation: 'dialog',
      validationSchema: z.object({ name: z.string().min(1) }),
      createTitle: () => '新建组件',
      toFormValues: (editing) => ({ name: editing?.name ?? '' }),
      toCreatePayload: (values) => ({ name: values.name }),
      schema: () => [
        formGrid({
          columns: 1,
          children: [
            textInput({
              name: 'name',
              label: '名称',
              required: true,
            }),
          ],
        }),
      ],
    },
    show: {
      pageTitle: (record, id) => `组件 ${record?.name ?? id}`,
      backToListLabel: () => '返回列表',
      headerTitle: (record) => record.name,
      headerActions: (record, { optimisticPatch, can }) =>
        can('edit', record)
          ? [
              defineAction<DemoItem>({
                key: 'activate',
                label: '激活',
                handler: async () => {
                  await optimisticPatch({ id: record.id, data: { status: 'active' } })
                },
              }),
            ]
          : [],
      infolist: () => [
        textEntry<DemoItem>({ name: 'id', label: 'ID' }),
        textEntry<DemoItem>({ name: 'name', label: '名称' }),
      ],
      extraComponent: defineComponent({
        props: { record: { type: Object, required: true } },
        setup(p) {
          return () => h('div', { 'data-test': 'extra-card' }, `EXT:${String(p.record.name)}`)
        },
      }),
    },
  })
}

describe('Refine + Filament 5 Resource Engine', () => {
  afterEach(() => {
    localStorage.clear()
  })

  it('maps REST endpoints and custom overrides in createRestDataProvider', async () => {
    const getSpy = vi.fn<(path: string, opts?: unknown) => Promise<unknown>>(async () => ({
      items: [],
      meta: { page: 1, pageSize: 10, total: 0, totalPages: 0 },
    }))
    const postSpy = vi.fn<(path: string, body?: unknown) => Promise<unknown>>(async () => ({
      id: '1',
    }))
    const patchSpy = vi.fn<(path: string, body?: unknown) => Promise<unknown>>(async () => ({
      id: '1',
    }))
    const deleteSpy = vi.fn<(path: string) => Promise<unknown>>(async () => undefined)

    const mockHttp: RestHttpClient = {
      get: (path, options) => getSpy(path, options) as Promise<never>,
      post: (path, body) => postSpy(path, body) as Promise<never>,
      patch: (path, body) => patchSpy(path, body) as Promise<never>,
      delete: (path) => deleteSpy(path) as Promise<never>,
    }

    const dp = createRestDataProvider(mockHttp, { members: 'users' })
    const abort = new AbortController()

    await dp.getList('products', { page: 2, pageSize: 10 }, abort.signal)
    expect(getSpy).toHaveBeenCalledWith('/products', {
      query: { page: 2, pageSize: 10 },
      signal: abort.signal,
    })

    await dp.getOne('members', 'u1')
    expect(getSpy).toHaveBeenCalledWith('/users/u1', { signal: undefined })

    await dp.create('products', { name: 'Desk' })
    expect(postSpy).toHaveBeenCalledWith('/products', { name: 'Desk' })

    await dp.update('products', 'p1', { name: 'Desk Pro' })
    expect(patchSpy).toHaveBeenCalledWith('/products/p1', { name: 'Desk Pro' })

    await dp.deleteOne('members', 'u1')
    expect(deleteSpy).toHaveBeenCalledWith('/users/u1')
  })

  it('derives sorted navigation groups and enforces AccessControlProvider permissions', async () => {
    const router = createMemoryTestRouter()
    await router.push('/widgets')
    await router.isReady()

    const widgetRes = createDemoResource()
    const secretRes = defineResource<DemoItem>({
      name: 'secret',
      meta: {
        groupKey: 'admin',
        group: () => '管理',
        groupOrder: 5,
        icon: FolderTree,
        label: () => '机密模块',
        title: () => '机密模块',
      },
      table: { columns: () => [] },
    })

    let navState!: ReturnType<typeof useResourceNavigation>
    let canState!: ReturnType<typeof useCan>

    const Host = defineComponent({
      setup() {
        navState = useResourceNavigation()
        canState = useCan()
        return {}
      },
      template: '<div />',
    })

    mount(Host, {
      global: {
        plugins: [
          i18n,
          router,
          createResourcePlugin({
            dataProvider: wrapDataProvider({}),
            accessControlProvider: {
              can: ({ resource, action }) => {
                if (resource === 'secret' && action === 'list') return false
                return action === 'list' || action === 'show'
              },
            },
            resources: [widgetRes, secretRes],
          }),
        ],
      },
    })

    expect(navState.navGroups.value).toHaveLength(1)
    expect(navState.navGroups.value[0]?.items[0]?.title).toBe('组件')
    expect(navState.activeSectionTitle.value).toBe('组件')
    expect(canState.can('widgets', 'list')).toBe(true)
    expect(canState.can('widgets', 'create')).toBe(false)
    expect(canState.can('secret', 'list')).toBe(false)
  })

  it('controls create/write visibility by role and submits form creation in ResourceListPage', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryTestRouter()
    await router.push('/widgets')
    await router.isReady()

    const widgetRes = createDemoResource()
    const createMock = vi.fn<(resource: string, payload: unknown) => Promise<DemoItem>>(
      async (_res, payload) => ({ id: 'w2', status: 'active', ...(payload as { name: string }) }),
    )
    const dataProvider = wrapDataProvider({
      getList: vi.fn<
        (resource: string, params: ListQueryParams) => Promise<PaginatedResponse<DemoItem>>
      >(async () => ({
        items: [{ id: 'w1', name: '初始组件', status: 'active' }],
        meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
      })),
      getOne: vi.fn<() => Promise<DemoItem>>(async () => ({
        id: 'w1',
        name: '初始组件',
        status: 'active',
      })),
      create: createMock,
    })

    const viewerWrapper = mount(ResourceListPage, {
      props: { resource: widgetRes },
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({
            dataProvider,
            accessControlProvider: { can: ({ action }) => action === 'list' || action === 'show' },
            resources: [widgetRes],
          }),
        ],
      },
    })
    await flushPromises()
    expect(viewerWrapper.text()).toContain('初始组件')
    expect(viewerWrapper.findAll('button').some((b) => b.text().includes('新建组件'))).toBe(false)

    const adminWrapper = mount(ResourceListPage, {
      props: { resource: widgetRes },
      attachTo: document.body,
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({
            dataProvider,
            accessControlProvider: { can: () => true },
            resources: [widgetRes],
          }),
        ],
      },
    })
    await flushPromises()

    const createBtn = adminWrapper.findAll('button').find((b) => b.text().includes('新建组件'))
    expect(createBtn).toBeTruthy()
    await createBtn!.trigger('click')
    await flushPromises()

    const formEl = document.body.querySelector('form')
    expect(formEl).toBeTruthy()
    const nameInput = formEl!.querySelector('input')
    expect(nameInput).toBeTruthy()
    nameInput!.value = '新硬件模块'
    nameInput!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()

    formEl!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => {
      expect(createMock).toHaveBeenCalledWith('widgets', { name: '新硬件模块' })
    })
    adminWrapper.unmount()
  })

  it('renders error retry and detail extraComponent + optimistic action in ResourceShowPage', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryTestRouter()
    await router.push('/widgets/w1')
    await router.isReady()

    const widgetRes = createDemoResource()
    const getOneMock = vi
      .fn<(resource: string, id: string) => Promise<DemoItem>>()
      .mockRejectedValueOnce(new Error('暂时不可用'))
      .mockResolvedValueOnce({ id: 'w1', name: '网关传感器', status: 'draft' })
    const updateMock = vi.fn<(resource: string, id: string, data: unknown) => Promise<DemoItem>>(
      async () => ({ id: 'w1', name: '网关传感器', status: 'active' }),
    )

    const wrapper = mount(ResourceShowPage, {
      props: { resource: widgetRes, id: 'w1' },
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({
            dataProvider: wrapDataProvider({
              getOne: getOneMock,
              update: updateMock,
            }),
            accessControlProvider: { can: () => true },
            resources: [widgetRes],
          }),
        ],
      },
    })

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('暂时不可用')
    })

    const retryBtn = wrapper.findAll('button').find((b) => b.text().includes('重新加载'))
    expect(retryBtn).toBeTruthy()
    await retryBtn!.trigger('click')

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('EXT:网关传感器')
    })

    const activateBtn = wrapper.findAll('button').find((b) => b.text().includes('激活'))
    expect(activateBtn).toBeTruthy()
    await activateBtn!.trigger('click')

    await vi.waitFor(() => {
      expect(updateMock).toHaveBeenCalledWith('widgets', 'w1', { status: 'active' })
    })
  })

  it('guards dirty ResourceFormModal close with unsaved-changes confirmation and prefetches row on focusin', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryTestRouter()
    await router.push('/widgets')
    await router.isReady()

    const getOneMock = vi.fn<(resource: string, id: string) => Promise<DemoItem>>(async () => ({
      id: 'w1',
      name: '网关传感器',
      status: 'active',
    }))
    const widgetRes = createDemoResource(true)
    const wrapper = mount(ResourceListPage, {
      props: { resource: widgetRes },
      attachTo: document.body,
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({
            dataProvider: wrapDataProvider({
              getList: async () => ({
                items: [{ id: 'w1', name: '网关传感器', status: 'active' }],
                meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
              }),
              getOne: getOneMock,
            }),
            accessControlProvider: { can: () => true },
            resources: [widgetRes],
          }),
        ],
      },
    })
    await flushPromises()

    // Focus row -> triggers prefetch
    const dataRow = wrapper.find('tbody tr')
    expect(dataRow.exists()).toBe(true)
    await dataRow.trigger('focusin')
    await vi.waitFor(() => {
      expect(getOneMock).toHaveBeenCalledWith('widgets', 'w1', expect.any(AbortSignal))
    })

    // Open create modal, dirty input, cancel -> prompts unsaved confirmation
    const createBtn = wrapper.findAll('button').find((b) => b.text().includes('新建组件'))
    await createBtn!.trigger('click')
    await flushPromises()

    const nameInput = document.body.querySelector('form input') as HTMLInputElement | null
    expect(nameInput).toBeTruthy()
    nameInput!.value = '草稿未保存'
    nameInput!.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()

    const cancelBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('取消'),
    )
    cancelBtn!.click()
    await flushPromises()
    expect(document.body.textContent).toContain('放弃未保存的更改')

    // Keep editing -> AlertDialog closes, form remains open with input intact
    const keepBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('继续编辑'),
    )
    keepBtn!.click()
    await flushPromises()
    expect(document.body.querySelector('form')).toBeTruthy()

    // Trigger cancel again and confirm discard
    cancelBtn!.click()
    await flushPromises()
    const discardBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('放弃并关闭'),
    )
    discardBtn!.click()
    await flushPromises()
    expect(document.body.querySelector('form')).toBeNull()

    wrapper.unmount()
  })

  it('applies differentiated createOverlay / editOverlay and show.previewOverlay configurations', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryTestRouter()
    await router.push('/widgets')
    await router.isReady()

    const baseRes = createDemoResource()
    const customRes = defineResource<
      DemoItem,
      DemoItem,
      { name: string },
      { status: 'draft' | 'active' },
      { name: string }
    >({
      ...baseRes,
      form: {
        ...baseRes.form!,
        presentation: 'dialog',
        size: 'md',
        createOverlay: { presentation: 'dialog', size: 'sm' },
        editOverlay: { presentation: 'sheet', size: '3xl', fullscreen: 'toggle' },
      },
      table: {
        ...baseRes.table,
        columns: ({ helpers }) => [
          textColumn<DemoItem, string>({ accessorKey: 'name', header: '名称' }),
          customColumn<DemoItem, string>({
            accessorKey: 'id',
            header: '操作',
            cell: ({ row }) =>
              h('div', [
                h(
                  'button',
                  { 'data-test': 'edit-row', onClick: () => helpers.openEdit(row.original) },
                  '编辑',
                ),
                h(
                  'button',
                  { 'data-test': 'view-row', onClick: () => helpers.openPreview(row.original.id) },
                  '预览',
                ),
              ]),
          }),
        ],
      },
      show: {
        ...baseRes.show!,
        previewOverlay: {
          presentation: 'dialog',
          size: '4xl',
          fullscreen: 'toggle',
          scrollable: 'page',
        },
      },
    })

    const wrapper = mount(ResourceListPage, {
      props: { resource: customRes },
      attachTo: document.body,
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({
            dataProvider: wrapDataProvider({
              getList: async () => ({
                items: [{ id: 'w1', name: '智能节点', status: 'active' }],
                meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
              }),
              getOne: async () => ({ id: 'w1', name: '智能节点', status: 'active' }),
            }),
            accessControlProvider: { can: () => true },
            resources: [customRes],
          }),
        ],
      },
    })
    await flushPromises()

    // 1. Create uses createOverlay -> sm Dialog
    const createBtn = wrapper.findAll('button').find((b) => b.text().includes('新建组件'))
    await createBtn!.trigger('click')
    await flushPromises()
    const createDialog = document.body.querySelector('[data-slot="dialog-content"]') as HTMLElement
    expect(createDialog.className).toContain('sm:max-w-sm')
    Array.from(document.body.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('取消'))!
      .click()
    await flushPromises()

    // 2. Edit uses editOverlay -> 3xl Sheet with fullscreen toggle
    await wrapper.find('[data-test="edit-row"]').trigger('click')
    await flushPromises()
    const editSheet = document.body.querySelector('[data-slot="sheet-content"]') as HTMLElement
    expect(editSheet).toBeTruthy()
    expect(editSheet.className).toContain('data-[side=right]:sm:max-w-3xl')
    expect(document.body.querySelector('[data-slot="overlay-fullscreen-toggle"]')).toBeTruthy()
    Array.from(document.body.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('取消'))!
      .click()
    await flushPromises()

    // 3. Preview uses show.previewOverlay -> 4xl page-scroll Dialog
    await wrapper.find('[data-test="view-row"]').trigger('click')
    await vi.waitFor(() => {
      const previewDialog = document.body.querySelector(
        '[data-slot="dialog-content"]',
      ) as HTMLElement
      expect(previewDialog).toBeTruthy()
      expect(previewDialog.className).toContain('sm:max-w-4xl')
    })

    wrapper.unmount()
  })

  it('compiles all zh-CN / en-US locale strings and opens create & edit dialogs on usersResource without i18n errors', async () => {
    const flattenKeys = (obj: unknown, prefix = ''): string[] => {
      if (!obj || typeof obj !== 'object') return prefix ? [prefix] : []
      return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
        flattenKeys(v, prefix ? `${prefix}.${k}` : k),
      )
    }

    for (const locale of ['zh-CN', 'en-US'] as const) {
      i18n.global.locale.value = locale
      const catalog = i18n.global.getLocaleMessage(locale)
      for (const key of flattenKeys(catalog)) {
        expect(() => i18n.global.t(key)).not.toThrow()
      }
    }
    i18n.global.locale.value = 'zh-CN'

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryTestRouter()
    await router.push('/widgets')
    await router.isReady()

    const wrapper = mount(ResourceListPage, {
      props: { resource: usersResource },
      attachTo: document.body,
      global: {
        plugins: [
          i18n,
          router,
          [VueQueryPlugin, { queryClient }],
          createResourcePlugin({
            dataProvider: wrapDataProvider({
              getList: async () => ({
                items: [
                  {
                    id: 'u1',
                    name: '林知夏',
                    email: 'admin@example.com',
                    role: 'admin',
                    status: 'active',
                    emailVerified: true,
                    lastLoginAt: null,
                    createdAt: '2026-01-01T00:00:00Z',
                  },
                ],
                meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
              }),
            }),
            accessControlProvider: { can: () => true },
            resources: [usersResource],
          }),
        ],
      },
    })
    await flushPromises()

    // Click Create User -> Dialog mounts cleanly with email placeholder
    const createBtn = wrapper.findAll('button').find((b) => b.text().includes('新建用户'))
    expect(createBtn).toBeTruthy()
    await createBtn!.trigger('click')
    await flushPromises()

    const createDialog = document.body.querySelector('[data-slot="dialog-content"]') as HTMLElement
    expect(createDialog).toBeTruthy()
    expect(createDialog.textContent).toContain('新建用户')
    expect(createDialog.querySelector('input[type="email"]')?.getAttribute('placeholder')).toBe(
      '例如：user@example.com',
    )

    Array.from(document.body.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('取消'))!
      .click()
    await flushPromises()

    // Click Edit User -> Dialog mounts cleanly with prefilled user values
    const editBtn = wrapper.find('button[aria-label="编辑"]')
    expect(editBtn.exists()).toBe(true)
    await editBtn.trigger('click')
    await flushPromises()

    const editDialog = document.body.querySelector('[data-slot="dialog-content"]') as HTMLElement
    expect(editDialog).toBeTruthy()
    expect(editDialog.textContent).toContain('编辑用户 · 林知夏')
    expect((editDialog.querySelector('input[type="email"]') as HTMLInputElement).value).toBe(
      'admin@example.com',
    )

    wrapper.unmount()
  })
})
