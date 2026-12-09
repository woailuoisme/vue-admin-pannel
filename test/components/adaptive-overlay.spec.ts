import { computed, shallowRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  AdaptiveOverlay,
  RecordPreviewSheet,
  resolveOverlayOptions,
  useRecordPreview,
  type OverlayOptions,
} from '@/components/overlay'
import { setAppLocale } from '@/locales'

const originalMatchMedia = window.matchMedia

function mockMatchMedia(matches: boolean) {
  window.matchMedia = vi.fn<(query: string) => MediaQueryList>((query) => ({
    matches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
}

describe('AdaptiveOverlay & resolveOverlayOptions', () => {
  afterEach(() => {
    window.matchMedia = originalMatchMedia
    setAppLocale('zh-CN')
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('merges base and operation-level overrides cleanly', () => {
    const defaultSheet = resolveOverlayOptions({ presentation: 'sheet' })
    expect(defaultSheet.presentation).toBe('sheet')
    expect(defaultSheet.size).toBe('lg')
    expect(defaultSheet.scrollMode).toBe('body')

    const editSheet = resolveOverlayOptions(
      { presentation: 'dialog', size: 'md', scrollable: true },
      { presentation: 'sheet', size: '3xl', side: 'left', fullscreen: 'toggle', scrollable: false },
    )
    expect(editSheet.presentation).toBe('sheet')
    expect(editSheet.size).toBe('3xl')
    expect(editSheet.side).toBe('left')
    expect(editSheet.fullscreen).toBe('toggle')
    expect(editSheet.scrollMode).toBe('none')
  })

  it('applies size presets, sticky scrollable body, fullscreen toggle, and Esc step-back on Dialog', async () => {
    mockMatchMedia(false)
    const options: OverlayOptions = {
      presentation: 'dialog',
      size: '2xl',
      fullscreen: 'toggle',
      scrollable: 'body',
    }

    const wrapper = mount(AdaptiveOverlay, {
      props: {
        open: true,
        title: '订单详情配置',
        description: '验证大小与全屏切换',
        options,
      },
      slots: {
        default: '<div class="h-[900px]">长表单内容</div>',
        footer: '<button type="button">保存</button>',
      },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    const dialogContent = document.body.querySelector('[data-slot="dialog-content"]') as HTMLElement
    expect(dialogContent).toBeTruthy()
    expect(dialogContent.className).toContain('sm:max-w-2xl')
    expect(dialogContent.className).toContain('max-h-[90dvh]')

    const body = document.body.querySelector('[data-slot="overlay-body"]') as HTMLElement
    expect(body.className).toContain('overflow-y-auto')

    // Click fullscreen toggle -> enters fullscreen
    const fsBtn = document.body.querySelector('[data-slot="overlay-fullscreen-toggle"]') as HTMLButtonElement
    expect(fsBtn).toBeTruthy()
    expect(fsBtn.getAttribute('aria-label')).toBe('全屏显示')
    fsBtn.click()
    await flushPromises()

    expect(fsBtn.getAttribute('aria-label')).toBe('退出全屏')
    expect(dialogContent.className).toContain('w-screen')
    expect(dialogContent.className).toContain('h-dvh')

    // First Escape exits fullscreen without closing dialog
    dialogContent.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flushPromises()
    expect(document.body.querySelector('[data-slot="dialog-content"]')).toBeTruthy()
    expect(fsBtn.getAttribute('aria-label')).toBe('全屏显示')

    // Second Escape closes dialog
    dialogContent.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flushPromises()
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('supports horizontal Sheet with side/size presets and scrollable: page DialogScrollContent', async () => {
    mockMatchMedia(false)
    const sheetWrapper = mount(AdaptiveOverlay, {
      props: {
        open: true,
        title: '左侧宽抽屉',
        options: { presentation: 'sheet', side: 'left', size: '4xl' },
      },
      slots: { default: '<div>内容</div>' },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    const sheetContent = document.body.querySelector('[data-slot="sheet-content"]') as HTMLElement
    expect(sheetContent).toBeTruthy()
    expect(sheetContent.getAttribute('data-side')).toBe('left')
    expect(sheetContent.className).toContain('data-[side=left]:sm:max-w-4xl')
    sheetWrapper.unmount()

    const pageScrollWrapper = mount(AdaptiveOverlay, {
      props: {
        open: true,
        title: '整页滚动弹窗',
        options: { presentation: 'dialog', size: '3xl', scrollable: 'page' },
      },
      slots: { default: '<div>整页内容</div>' },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    const body = document.body.querySelector('[data-slot="overlay-body"]') as HTMLElement
    const dialogContent = document.body.querySelector('[data-slot="dialog-content"]') as HTMLElement
    expect(dialogContent.className).toContain('sm:max-w-3xl')
    expect(body.className).not.toContain('overflow-y-auto')
    pageScrollWrapper.unmount()
  })

  it('falls back to swipeable Drawer on mobile viewports when responsive is drawer and respects none', async () => {
    mockMatchMedia(true)
    const mobileWrapper = mount(AdaptiveOverlay, {
      props: {
        open: true,
        title: '移动端适配抽屉',
        options: { presentation: 'dialog', size: 'xl', responsive: 'drawer' },
      },
      slots: { default: '<div>Mobile Body</div>' },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    expect(document.body.querySelector('[data-slot="drawer-content"]')).toBeTruthy()
    expect(document.body.querySelector('[data-slot="dialog-content"]')).toBeNull()
    mobileWrapper.unmount()

    const desktopKeepWrapper = mount(AdaptiveOverlay, {
      props: {
        open: true,
        title: '强制保持弹窗',
        options: { presentation: 'dialog', size: 'md', responsive: 'none' },
      },
      slots: { default: '<div>Kept Dialog</div>' },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    expect(document.body.querySelector('[data-slot="dialog-content"]')).toBeTruthy()
    expect(document.body.querySelector('[data-slot="drawer-content"]')).toBeNull()
    desktopKeepWrapper.unmount()
  })

  it('guards closing with dirty confirmation AlertDialog', async () => {
    mockMatchMedia(false)
    const wrapper = mount(AdaptiveOverlay, {
      props: {
        open: true,
        title: '脏状态保护测试',
        dirty: true,
      },
      slots: {
        default: '<div>Form Body</div>',
        footer: '<button type="button" data-test="close-btn">关闭</button>',
      },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    const dialogContent = document.body.querySelector('[data-slot="dialog-content"]') as HTMLElement
    dialogContent.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await flushPromises()

    expect(document.body.textContent).toContain('放弃未保存的更改')
    expect(wrapper.emitted('update:open')).toBeUndefined()

    const discardBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('放弃并关闭'),
    )
    discardBtn!.click()
    await flushPromises()

    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
    wrapper.unmount()
  })

  it('keeps DialogScrollContent close button unobstructed when stickyHeader is enabled', async () => {
    mockMatchMedia(false)
    const wrapper = mount(AdaptiveOverlay, {
      props: {
        open: true,
        title: '长页面弹窗',
        options: { presentation: 'dialog', scrollable: 'page', stickyHeader: true },
      },
      slots: {
        default: '<div class="h-[1000px]">Body</div>',
      },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    const header = document.body.querySelector('[data-slot="dialog-header"]') as HTMLElement
    const body = document.body.querySelector('[data-slot="overlay-body"]') as HTMLElement
    expect(header.className).toContain('sticky')
    expect(header.className).not.toContain('z-20')
    expect(body.className).toContain('-z-10')
    wrapper.unmount()
  })

  it('omits RecordPreviewSheet position indicator when no valid record index exists', async () => {
    mockMatchMedia(false)
    const emptyPreview = {
      ...useRecordPreview(),
      open: shallowRef(true),
      canNavigate: computed(() => true),
      currentIndex: computed(() => -1),
      totalCount: computed(() => 0),
    }
    const wrapper = mount(RecordPreviewSheet, {
      props: {
        preview: emptyPreview,
        title: '空列表预览',
      },
      attachTo: document.body,
      global: { plugins: [] },
    })
    await flushPromises()

    expect(document.body.querySelector('[data-slot="preview-record-position"]')).toBeNull()
    wrapper.unmount()
  })
})
