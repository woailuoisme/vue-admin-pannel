import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  ActionButton,
  ActionGroup,
  ActionModalHost,
  defineAction,
  useActionRunner,
  type ActionConfig,
} from '@/components/action'
import { textInput } from '@/components/form'
import { i18n } from '@/locales'

interface DemoRecord {
  id: string
  name: string
  locked: boolean
}

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/items/:id', component: { template: '<div />' } },
    ],
  })
}

describe('Unified Action System (ActionButton, ActionGroup, ActionModalHost)', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
    document.body.innerHTML = ''
  })

  it('runs requiresConfirmation AlertDialog before calling handler', async () => {
    const router = createTestRouter()
    const handler = vi.fn<(ctx: DemoRecord, formValues?: Record<string, unknown>) => Promise<void>>(
      async () => {},
    )

    const deleteAction = defineAction<DemoRecord>({
      key: 'delete',
      label: '删除',
      variant: 'destructive',
      requiresConfirmation: true,
      confirmTitle: '确认删除记录',
      confirmDescription: (ctx) => `确定删除 ${ctx.name}？`,
      handler,
    })

    const Host = defineComponent({
      components: { ActionButton },
      setup() {
        const record: DemoRecord = { id: '1', name: '示例商品', locked: false }
        return { deleteAction, record }
      },
      template: '<ActionButton :action="deleteAction" :context="record" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [i18n, router] },
    })

    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(handler).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('确认删除记录')
    expect(document.body.textContent).toContain('确定删除 示例商品？')

    const confirmBtn = document.body.querySelector(
      '[data-slot="alert-dialog-action"]',
    ) as HTMLButtonElement | null
    expect(confirmBtn).toBeTruthy()
    confirmBtn!.click()
    await flushPromises()

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0]?.[0]).toMatchObject({ id: '1' })
    wrapper.unmount()
  })

  it('opens Dialog / SlideOver modal with SchemaForm and forwards validated values', async () => {
    const router = createTestRouter()
    const onSubmit = vi.fn<
      (ctx: DemoRecord, formValues?: Record<string, unknown>) => Promise<void>
    >(async () => {})

    const editAction = defineAction<DemoRecord>({
      key: 'rename',
      label: '重命名',
      modal: {
        title: (ctx) => `重命名 · ${ctx.name}`,
        slideOver: true,
        submitLabel: '保存新名称',
        schema: [
          textInput({
            name: 'name',
            label: '名称',
            required: true,
          }),
        ],
        validationSchema: z.object({
          name: z.string().trim().min(2, '至少 2 个字'),
        }),
        defaultValues: (ctx) => ({ name: ctx.name }),
      },
      handler: onSubmit,
    })

    const Host = defineComponent({
      components: { ActionButton, ActionModalHost },
      setup() {
        const runner = useActionRunner<DemoRecord>()
        const record: DemoRecord = { id: '9', name: '旧名称', locked: false }
        return { runner, editAction, record }
      },
      template:
        '<div><ActionButton :action="editAction" :context="record" :runner="runner" /><ActionModalHost :runner="runner" /></div>',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [i18n, router] },
    })

    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(document.body.textContent).toContain('重命名 · 旧名称')

    const input = document.body.querySelector('input') as HTMLInputElement
    expect(input).toBeTruthy()
    input.value = '新名称'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()

    const form = document.body.querySelector('form') as HTMLFormElement
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flushPromises()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[1]).toEqual({ name: '新名称' })
    wrapper.unmount()
  })

  it('filters ActionGroup visible/grouped items and navigates route targets', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const actions: ActionConfig<DemoRecord>[] = [
      {
        key: 'view',
        label: '查看详情',
        to: (ctx) => `/items/${ctx.id}`,
      },
      {
        key: 'secret',
        label: '隐藏按钮',
        visible: (ctx) => !ctx.locked,
        handler: vi.fn<() => void>(),
      },
      {
        key: 'archive',
        label: '归档',
        grouped: true,
        handler: vi.fn<() => void>(),
      },
    ]

    const Host = defineComponent({
      components: { ActionGroup },
      setup() {
        const record: DemoRecord = { id: '42', name: 'Order #42', locked: true }
        return { actions, record }
      },
      template: '<ActionGroup :actions="actions" :context="record" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [i18n, router] },
    })

    expect(wrapper.text()).toContain('查看详情')
    expect(wrapper.text()).not.toContain('隐藏按钮')
    // Single grouped action falls back into visible triggers + dropdown button
    expect(wrapper.find('a[href="/items/42"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('prevents navigation on disabled route actions and omits empty dynamic badges in ActionModalHost', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const disabledRoute = defineAction<DemoRecord>({
      key: 'go',
      label: '跳转详情',
      to: (ctx) => `/items/${ctx.id}`,
      disabled: true,
    })

    const modalNoBadge = defineAction<DemoRecord>({
      key: 'inspect',
      label: '打开表单',
      badge: () => undefined,
      modal: {
        title: '编辑',
        schema: [textInput({ name: 'name', label: '名称' })],
      },
    })

    const Host = defineComponent({
      components: { ActionButton },
      setup() {
        const record: DemoRecord = { id: '7', name: 'Item 7', locked: false }
        return { disabledRoute, modalNoBadge, record }
      },
      template:
        '<div><ActionButton :action="disabledRoute" :context="record" /><ActionButton :action="modalNoBadge" :context="record" /></div>',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [i18n, router] },
    })

    expect(wrapper.find('a[href="/items/7"]').exists()).toBe(false)
    const buttons = wrapper.findAll('button')
    expect(buttons[0]!.attributes('disabled')).toBeDefined()

    await buttons[1]!.trigger('click')
    await flushPromises()
    expect(document.body.querySelector('[data-slot="badge"]')).toBeNull()
    wrapper.unmount()
  })

  it('supports size, side, fullscreen toggle, and dirty unsaved guard in ActionModalHost', async () => {
    const router = createTestRouter()
    const drawerAction = defineAction<DemoRecord>({
      key: 'rich-edit',
      label: '高级编辑',
      modal: {
        title: '高级编辑抽屉',
        presentation: 'sheet',
        side: 'left',
        size: '3xl',
        fullscreen: 'toggle',
        schema: [textInput({ name: 'name', label: '名称' })],
        defaultValues: (ctx) => ({ name: ctx.name }),
      },
      handler: vi.fn<() => Promise<void>>(async () => {}),
    })

    const Host = defineComponent({
      components: { ActionButton, ActionModalHost },
      setup() {
        const runner = useActionRunner<DemoRecord>()
        const record: DemoRecord = { id: '12', name: '初始值', locked: false }
        return { runner, drawerAction, record }
      },
      template:
        '<div><ActionButton :action="drawerAction" :context="record" :runner="runner" /><ActionModalHost :runner="runner" /></div>',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [i18n, router] },
    })

    await wrapper.find('button').trigger('click')
    await flushPromises()

    const sheetContent = document.body.querySelector('[data-slot="sheet-content"]') as HTMLElement
    expect(sheetContent).toBeTruthy()
    expect(sheetContent.getAttribute('data-side')).toBe('left')
    expect(sheetContent.className).toContain('data-[side=left]:sm:max-w-3xl')

    const fsBtn = document.body.querySelector(
      '[data-slot="overlay-fullscreen-toggle"]',
    ) as HTMLButtonElement
    expect(fsBtn).toBeTruthy()
    fsBtn.click()
    await flushPromises()
    expect(sheetContent.className).toContain('w-screen')

    // Dirty input -> Cancel triggers unsaved-changes confirmation inside ActionModalHost
    const input = document.body.querySelector('form input') as HTMLInputElement
    input.value = '已修改值'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()

    const cancelBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('取消'),
    )
    cancelBtn!.click()
    await flushPromises()
    expect(document.body.textContent).toContain('放弃未保存的更改')

    const discardBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('放弃并关闭'),
    )
    discardBtn!.click()
    await flushPromises()
    expect(document.body.querySelector('form')).toBeNull()
    wrapper.unmount()
  })
})
