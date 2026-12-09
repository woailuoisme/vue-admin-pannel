import { defineComponent, ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { RecordPreviewSheet, useRecordPreview } from '@/components/overlay'
import { m } from '@/paraglide/messages'

describe('useRecordPreview & RecordPreviewSheet', () => {
  it('navigates prev/next via methods and J/K hotkeys while skipping editable targets', async () => {
    const ids = ref(['r1', 'r2', 'r3'])
    let preview!: ReturnType<typeof useRecordPreview>

    const Host = defineComponent({
      setup() {
        preview = useRecordPreview({ recordIds: ids })
        return {}
      },
      template: '<input data-testid="editable" />',
    })

    const wrapper = mount(Host, { attachTo: document.body })
    preview.openPreview('r1')
    expect(preview.open.value).toBe(true)
    expect(preview.currentIndex.value).toBe(0)
    expect(preview.hasPrev.value).toBe(false)
    expect(preview.hasNext.value).toBe(true)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }))
    expect(preview.recordId.value).toBe('r2')

    const input = wrapper.find('[data-testid="editable"]').element as HTMLInputElement
    input.focus()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }))
    expect(preview.recordId.value).toBe('r2')
    input.blur()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', bubbles: true }))
    expect(preview.recordId.value).toBe('r1')

    preview.closePreview()
    await flushPromises()
    expect(preview.recordId.value).toBeNull()
    wrapper.unmount()
  })

  it('renders error retry, content slot, navigation controls, and action events in RecordPreviewSheet', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/orders', component: { template: '<div />' } },
        { path: '/orders/:id', component: { template: '<div />' } },
      ],
    })
    await router.push('/orders')
    await router.isReady()

    const onRetry = vi.fn<() => void>()
    const onEdit = vi.fn<() => void>()
    const onDelete = vi.fn<() => void>()

    const errorPreview = useRecordPreview()
    errorPreview.openPreview('o1')

    const errorWrapper = mount(RecordPreviewSheet, {
      props: {
        preview: errorPreview,
        title: 'Order Preview',
        isError: true,
        loadFailedTitle: 'Load failed',
        loadFailedDescription: 'Server timeout',
        onRetry,
      },
      attachTo: document.body,
      global: { plugins: [router] },
    })
    await flushPromises()
    expect(document.body.textContent).toContain('Server timeout')
    const retryBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(m.actions_retry()),
    )
    expect(retryBtn).toBeDefined()
    retryBtn!.click()
    expect(onRetry).toHaveBeenCalledTimes(1)
    errorWrapper.unmount()

    const navPreview = useRecordPreview({ recordIds: ['o1', 'o2'] })
    navPreview.openPreview('o1')

    const wrapper = mount(RecordPreviewSheet, {
      props: {
        preview: navPreview,
        title: 'Order Preview',
        hasRecord: true,
        showUrl: '/orders/o1',
        canEdit: true,
        canDelete: true,
        onEdit,
        onDelete,
      },
      slots: {
        default: '<div data-testid="preview-body">Body Content</div>',
      },
      attachTo: document.body,
      global: { plugins: [router] },
    })
    await flushPromises()

    expect(document.body.textContent).toContain('Body Content')
    expect(document.body.querySelector('[data-slot="preview-record-position"]')?.textContent?.trim()).toBe('1 / 2')

    const nextBtn = document.body.querySelector('[data-slot="preview-next-record"]') as HTMLButtonElement | null
    nextBtn!.click()
    await flushPromises()
    expect(navPreview.recordId.value).toBe('o2')
    expect(navPreview.currentIndex.value).toBe(1)

    const editBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === m.actions_edit(),
    )
    editBtn!.click()
    expect(onEdit).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })
})
