import { defineComponent, ref, type PropType } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ActionButton,
  ActionGroup,
  ActionModalHost,
  defineAction,
  provideActionRunner,
  useActionRunner,
  type ActionDef,
} from '@/components/action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { setAppLocale } from '@/locales'
import { m } from '@/paraglide/messages'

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

const RenameModalContent = defineComponent({
  props: {
    context: { type: Object as PropType<DemoRecord>, required: true },
    onSubmit: { type: Function as PropType<(payload?: unknown) => void>, required: true },
    onCancel: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const name = ref(props.context.name)
    return { name }
  },
  components: { Button, Input },
  template: `
    <form class="flex flex-col gap-3" @submit.prevent="onSubmit({ name })">
      <Input v-model="name" />
      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline" @click="onCancel">取消</Button>
        <Button type="submit">保存新名称</Button>
      </div>
    </form>
  `,
})

describe('Unified Action System (ActionButton, ActionGroup, ActionModalHost)', () => {
  afterEach(() => {
    setAppLocale('zh-CN')
    document.body.innerHTML = ''
  })

  it('runs requiresConfirmation AlertDialog before calling handler', async () => {
    const router = createTestRouter()
    const handler = vi.fn<(ctx: DemoRecord, formValues?: unknown) => Promise<void>>(async () => {})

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
      global: { plugins: [router] },
    })

    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(handler).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('确认删除记录')
    expect(document.body.textContent).toContain('确定删除 示例商品？')

    const confirmBtn = document.body.querySelector('[data-slot="alert-dialog-action"]') as HTMLButtonElement | null
    expect(confirmBtn).toBeTruthy()
    confirmBtn!.click()
    await flushPromises()

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0]?.[0]).toMatchObject({ id: '1' })
    wrapper.unmount()
  })

  it('opens Dialog / SlideOver modal with modal.component and forwards submitted payload', async () => {
    const router = createTestRouter()
    const onSubmit = vi.fn<(ctx: DemoRecord, payload?: unknown) => Promise<void>>(async () => {})

    const editAction = defineAction<DemoRecord>({
      key: 'rename',
      label: '重命名',
      modal: {
        title: (ctx) => `重命名 · ${ctx.name}`,
        presentation: 'sheet',
        component: RenameModalContent,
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
      global: { plugins: [router] },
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

    const actions: ActionDef<DemoRecord>[] = [
      defineAction<DemoRecord>({
        key: 'view',
        label: '查看详情',
        to: (ctx) => `/items/${ctx.id}`,
      }),
      defineAction<DemoRecord>({
        key: 'secret',
        label: '隐藏按钮',
        visible: (ctx) => !ctx.locked,
        handler: vi.fn<() => void>(),
      }),
      defineAction<DemoRecord>({
        key: 'archive',
        label: '归档',
        grouped: true,
        handler: vi.fn<() => void>(),
      }),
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
      global: { plugins: [router] },
    })

    expect(wrapper.text()).toContain('查看详情')
    expect(wrapper.text()).not.toContain('隐藏按钮')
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
        component: RenameModalContent,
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
      global: { plugins: [router] },
    })

    expect(wrapper.find('a[href="/items/7"]').exists()).toBe(false)
    const buttons = wrapper.findAll('button')
    expect(buttons[0]!.attributes('disabled')).toBeDefined()

    await buttons[1]!.trigger('click')
    await flushPromises()
    expect(document.body.querySelector('[data-slot="badge"]')).toBeNull()
    wrapper.unmount()
  })

  it('supports size, side, fullscreen toggle, and #modal slot cancellation in ActionModalHost', async () => {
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
      },
      handler: vi.fn<() => Promise<void>>(async () => {}),
    })

    const Host = defineComponent({
      components: { ActionButton, ActionModalHost, Button },
      setup() {
        const runner = useActionRunner<DemoRecord>()
        const record: DemoRecord = { id: '12', name: '初始值', locked: false }
        return { runner, drawerAction, record }
      },
      template: `
        <div>
          <ActionButton :action="drawerAction" :context="record" :runner="runner" />
          <ActionModalHost :runner="runner">
            <template #modal="{ close, context }">
              <div class="flex flex-col gap-3">
                <span>{{ context.name }}</span>
                <Button type="button" variant="outline" @click="close">关闭</Button>
              </div>
            </template>
          </ActionModalHost>
        </div>
      `,
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [router] },
    })

    await wrapper.find('button').trigger('click')
    await flushPromises()

    const sheetContent = document.body.querySelector('[data-slot="sheet-content"]') as HTMLElement
    expect(sheetContent).toBeTruthy()
    expect(sheetContent.getAttribute('data-side')).toBe('left')
    expect(sheetContent.className).toContain('data-[side=left]:sm:max-w-3xl')

    const fsBtn = document.body.querySelector('[data-slot="overlay-fullscreen-toggle"]') as HTMLButtonElement
    expect(fsBtn).toBeTruthy()
    fsBtn.click()
    await flushPromises()
    expect(sheetContent.className).toContain('w-screen')

    const closeBtn = Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent?.includes('关闭'))
    closeBtn!.click()
    await flushPromises()
    expect(document.body.querySelector('[data-slot="sheet-content"]')).toBeNull()
    wrapper.unmount()
  })

  it('mounts only one ActionModalHost across multiple buttons inside provideActionRunner', async () => {
    const router = createTestRouter()
    const clicked: string[] = []

    const a1 = defineAction<DemoRecord>({
      key: 'a1',
      label: '动作一',
      requiresConfirmation: true,
      handler: (r) => {
        clicked.push(`a1:${r.id}`)
      },
    })
    const a2 = defineAction<DemoRecord>({
      key: 'a2',
      label: '动作二',
      requiresConfirmation: true,
      handler: (r) => {
        clicked.push(`a2:${r.id}`)
      },
    })

    const Host = defineComponent({
      components: { ActionButton, ActionModalHost },
      setup() {
        const runner = provideActionRunner(useActionRunner<DemoRecord>())
        const record: DemoRecord = { id: '7', name: 'Test', locked: false }
        return { runner, a1, a2, record }
      },
      template:
        '<div><ActionButton :action="a1" :context="record" /><ActionButton :action="a2" :context="record" /><ActionModalHost :runner="runner" /></div>',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [router] },
    })

    expect(wrapper.findAllComponents(ActionModalHost)).toHaveLength(1)
    await wrapper.findAll('button')[1]!.trigger('click')
    await flushPromises()

    const confirmBtn = document.body.querySelector('[data-slot="alert-dialog-action"]') as HTMLButtonElement
    expect(confirmBtn).toBeTruthy()
    confirmBtn.click()
    await flushPromises()
    expect(clicked).toEqual(['a2:7'])
    wrapper.unmount()
  })

  it('keeps modalState open and skips duplicate submission when another action is pending', async () => {
    let resolveModal!: () => void
    const submitHandler = vi.fn<(r: DemoRecord) => Promise<void>>(
      () =>
        new Promise<void>((resolve) => {
          resolveModal = resolve
        }),
    )

    const editAction = defineAction<DemoRecord>({
      key: 'edit-note',
      label: '编辑备注',
      modal: {
        title: '编辑备注',
      },
      handler: submitHandler,
    })

    let runner!: ReturnType<typeof useActionRunner<DemoRecord>>
    const Host = defineComponent({
      setup() {
        runner = useActionRunner<DemoRecord>()
        return {}
      },
      template: '<div />',
    })
    const wrapper = mount(Host, { global: { plugins: [] } })

    const record: DemoRecord = { id: '9', name: 'Item', locked: false }
    await runner.trigger(editAction, record)
    expect(runner.modalOpen.value).toBe(true)

    const firstSubmit = runner.submitModal({ note: 'first' })
    expect(runner.isModalPending.value).toBe(true)

    await runner.submitModal({ note: 'second' })
    expect(submitHandler).toHaveBeenCalledTimes(1)
    expect(runner.modalOpen.value).toBe(true)

    resolveModal()
    await firstSubmit
    expect(runner.modalOpen.value).toBe(false)
    wrapper.unmount()
  })

  it('updates confirm/modal copy reactively on locale change and preserves last snapshot while closing', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const confirmAction = defineAction<DemoRecord>({
      key: 'archive',
      label: () => m.actions_confirm(),
      requiresConfirmation: true,
      confirmTitle: (ctx) => `${m.actions_confirm_action()}: ${ctx.name}`,
      handler: vi.fn<() => void>(),
    })

    const modalAction = defineAction<DemoRecord>({
      key: 'edit',
      label: 'Edit',
      modal: {
        title: () => m.actions_edit(),
        component: RenameModalContent,
      },
      handler: vi.fn<() => void>(),
    })

    let runner!: ReturnType<typeof useActionRunner<DemoRecord>>
    const Host = defineComponent({
      components: { ActionModalHost },
      setup() {
        runner = useActionRunner<DemoRecord>()
        return { runner }
      },
      template: '<ActionModalHost :runner="runner" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [router] },
    })

    const record: DemoRecord = { id: '1', name: 'Alpha', locked: false }
    await runner.trigger(confirmAction, record)
    await flushPromises()
    expect(document.body.textContent).toContain('确认执行操作: Alpha')

    setAppLocale('en-US')
    await flushPromises()
    expect(document.body.textContent).toContain('Confirm Action: Alpha')

    runner.confirmOpen.value = false
    await flushPromises()
    const confirmDialog = wrapper.findComponent({ name: 'ConfirmDialog' })
    expect(confirmDialog.props('title')).toBe('Confirm Action: Alpha')

    setAppLocale('zh-CN')
    await runner.trigger(modalAction, record)
    await flushPromises()
    expect(document.body.textContent).toContain('编辑')

    setAppLocale('en-US')
    await flushPromises()
    expect(document.body.textContent).toContain('Edit')

    runner.modalOpen.value = false
    await flushPromises()
    const adaptiveOverlay = wrapper.findComponent({ name: 'AdaptiveOverlay' })
    expect(adaptiveOverlay.props('title')).toBe('Edit')
    wrapper.unmount()
  })

  it('renders grouped regular and destructive dropdown actions with separator and clean router links', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()

    const actions: ActionDef<DemoRecord>[] = [
      defineAction<DemoRecord>({
        key: 'detail',
        label: '详情页',
        grouped: true,
        to: (ctx) => `/items/${ctx.id}`,
      }),
      defineAction<DemoRecord>({
        key: 'remove',
        label: '移除',
        grouped: true,
        variant: 'destructive',
        handler: vi.fn<() => void>(),
      }),
    ]

    const record: DemoRecord = { id: '88', name: 'Row 88', locked: false }
    const Host = defineComponent({
      components: { ActionGroup },
      setup() {
        return { actions, record }
      },
      template: '<ActionGroup :actions="actions" :context="record" />',
    })

    const wrapper = mount(Host, {
      attachTo: document.body,
      global: { plugins: [router] },
    })

    const trigger = wrapper.find('button')
    await trigger.trigger('pointerdown', { button: 0 })
    await trigger.trigger('click')
    await flushPromises()

    expect(document.body.querySelector('[data-slot="dropdown-menu-separator"]')).toBeTruthy()
    const link = document.body.querySelector('a[href="/items/88"]') as HTMLElement | null
    expect(link).toBeTruthy()
    expect(link?.className).not.toContain('gap-2')
    wrapper.unmount()
  })
})
