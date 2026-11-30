import { nextTick, shallowRef } from 'vue'
import { Editor } from '@tiptap/core'
import Uppy from '@uppy/core'
import { flushPromises, mount } from '@vue/test-utils'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  FileUploadField,
  MarkdownField,
  RichEditorField,
  type UploadedFileItem,
} from '@/components/form'
import FormFileUploadField from '@/components/form/fields/FormFileUploadField.vue'
import FormMarkdownField from '@/components/form/fields/FormMarkdownField.vue'
import FormRichEditorField from '@/components/form/fields/FormRichEditorField.vue'
import { i18n } from '@/locales'
import { uploadFileWithUppy } from '@/lib/upload'
import { handlers } from '@/mocks/handlers'
import { MAX_MOCK_UPLOAD_BYTES } from '@/mocks/handlers/uploads'

const server = setupServer(...handlers)

function createEmptyRect() {
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    bottom: 0,
    right: 0,
    width: 0,
    height: 0,
    toJSON: () => ({}),
  }
}

const origRangeGetClientRects =
  typeof Range !== 'undefined' ? Range.prototype.getClientRects : undefined
const origRangeGetBoundingClientRect =
  typeof Range !== 'undefined' ? Range.prototype.getBoundingClientRect : undefined
const origElementGetClientRects =
  typeof Element !== 'undefined' ? Element.prototype.getClientRects : undefined

function setInputFiles(input: HTMLInputElement, files: File[]) {
  Object.defineProperty(input, 'files', { value: files, configurable: true })
}

async function clickTableMenuItem(
  trigger: ReturnType<ReturnType<typeof mount>['find']>,
  labelKey: string,
) {
  if (trigger.attributes('aria-expanded') !== 'true') {
    await trigger.trigger('click')
    await flushPromises()
  }
  const item = Array.from(document.body.querySelectorAll('[role="menuitem"]')).find((el) =>
    el.textContent?.includes(i18n.global.t(labelKey)),
  ) as HTMLElement | undefined
  expect(item).toBeDefined()
  item!.click()
  await flushPromises()
}

describe('Uppy v6 FileUpload & Tiptap v3 RichEditor / Markdown', () => {
  beforeAll(() => {
    server.listen({ onUnhandledFrame: 'error' })
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserverMock {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    if (typeof Range !== 'undefined') {
      Range.prototype.getClientRects = () =>
        Object.assign([createEmptyRect()], {
          item: () => createEmptyRect(),
        }) as unknown as DOMRectList
      Range.prototype.getBoundingClientRect = createEmptyRect as () => DOMRect
    }
    if (typeof Element !== 'undefined') {
      Element.prototype.getClientRects = () =>
        Object.assign([createEmptyRect()], {
          item: () => createEmptyRect(),
        }) as unknown as DOMRectList
      if (typeof Element.prototype.getAnimations !== 'function') {
        Object.defineProperty(Element.prototype, 'getAnimations', {
          value: () => [],
          configurable: true,
        })
      }
      if (typeof Element.prototype.animate !== 'function') {
        Object.defineProperty(Element.prototype, 'animate', {
          value: () => ({
            playState: 'finished',
            cancel: () => {},
            finish: () => {},
            addEventListener: () => {},
            finished: Promise.resolve(),
          }),
          configurable: true,
        })
      }
    }
    if (typeof document !== 'undefined' && typeof document.getAnimations !== 'function') {
      Object.defineProperty(document, 'getAnimations', {
        value: () => [],
        configurable: true,
      })
    }
  })

  afterEach(() => {
    server.resetHandlers()
    i18n.global.locale.value = 'zh-CN'
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  afterAll(() => {
    server.close()
    vi.unstubAllGlobals()
    if (typeof Range !== 'undefined') {
      if (origRangeGetClientRects) Range.prototype.getClientRects = origRangeGetClientRects
      if (origRangeGetBoundingClientRect) {
        Range.prototype.getBoundingClientRect = origRangeGetBoundingClientRect
      }
    }
    if (typeof Element !== 'undefined' && origElementGetClientRects) {
      Element.prototype.getClientRects = origElementGetClientRects
    }
  })

  it('uploads concurrent multi-file batch without dropping items, enforces batch maxFiles, type-before-size, reorder & delete', async () => {
    const spy = vi.fn<(val: unknown) => void>()
    const wrapper = mount(FormFileUploadField, {
      attachTo: document.body,
      props: {
        id: 'uppy-batch-field',
        modelValue: [
          {
            id: 'existing-1',
            name: 'contract.pdf',
            size: 1024,
            type: 'application/pdf',
            url: '/mock-uploads/existing-1/contract.pdf',
          },
        ] satisfies UploadedFileItem[],
        config: FileUploadField.make('attachments')
          .label('Attachments')
          .endpoint('/uploads')
          .accept('image/*,.pdf')
          .maxSizeKb(1)
          .maxFiles(3)
          .multiple()
          .reorderable()
          .toConfig(),
        'onUpdate:modelValue': spy,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()
    const input = wrapper.find('input[type="file"]')
    expect(input.attributes('tabindex')).toBe('-1')
    expect(input.attributes('multiple')).toBeDefined()

    // Disallowed extension AND oversized -> reports type restriction first
    const oversizedExe = new File(['x'.repeat(2048)], 'malware.exe', {
      type: 'application/x-msdownload',
    })
    setInputFiles(input.element as HTMLInputElement, [oversizedExe])
    await input.trigger('change')
    await flushPromises()
    expect(wrapper.text()).toContain(
      i18n.global.t('form.fileTypeNotAllowed', { accept: 'image/*,.pdf' }),
    )

    // Batch upload 2 valid files simultaneously -> both preserved in emitted array
    const imgOne = new File(['png-1'], 'hero-1.png', { type: 'image/png' })
    const imgTwo = new File(['png-2'], 'hero-2.png', { type: 'image/png' })
    setInputFiles(input.element as HTMLInputElement, [imgOne, imgTwo])
    await input.trigger('change')

    await vi.waitFor(() => {
      const latest = spy.mock.calls.at(-1)?.[0] as UploadedFileItem[] | undefined
      expect(latest).toHaveLength(3)
    })

    const uploadedItems = spy.mock.calls.at(-1)?.[0] as UploadedFileItem[]
    expect(uploadedItems.map((i) => i.name)).toEqual(['contract.pdf', 'hero-1.png', 'hero-2.png'])
    expect(uploadedItems[1]?.url).toContain('data:image/svg+xml;charset=utf-8,')

    await wrapper.setProps({ modelValue: uploadedItems })
    await flushPromises()
    expect(
      wrapper.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`),
    ).toHaveLength(3)

    // Dropping extra file when at maxFiles is rejected
    const extraPdf = new File(['pdf'], 'extra.pdf', { type: 'application/pdf' })
    setInputFiles(input.element as HTMLInputElement, [extraPdf])
    await input.trigger('change')
    await flushPromises()
    expect(wrapper.text()).toContain(i18n.global.t('form.maxFilesExceeded', { count: 3 }))

    // Reorder second file up
    const moveUpButtons = wrapper.findAll(`button[aria-label="${i18n.global.t('table.moveUp')}"]`)
    await moveUpButtons[1]!.trigger('click')
    const reordered = spy.mock.calls.at(-1)?.[0] as UploadedFileItem[]
    expect(reordered[0]?.name).toBe('hero-1.png')

    // Delete first file
    await wrapper.setProps({ modelValue: reordered })
    const deleteButtons = wrapper.findAll(`button[aria-label="${i18n.global.t('actions.delete')}"]`)
    await deleteButtons[0]!.trigger('click')
    expect(spy.mock.calls.at(-1)?.[0] as UploadedFileItem[]).toHaveLength(2)

    // Disabled state locks drag handles and action buttons
    await wrapper.setProps({
      disabled: true,
      modelValue: spy.mock.calls.at(-1)?.[0] as UploadedFileItem[],
    })
    const lockedHandles = wrapper.findAll(
      `button[aria-label="${i18n.global.t('form.dragToReorder')}"]`,
    )
    expect(lockedHandles).toHaveLength(2)
    for (const handleBtn of lockedHandles) {
      expect(handleBtn.attributes('disabled')).toBeDefined()
    }

    wrapper.unmount()
  })

  it('supports single-file mode replacement, surfaces 422 server messages, clears error on cancel, and revokes blob previews', async () => {
    const revokeSpy = vi.fn<(url: string) => void>()
    const createSpy = vi.fn<() => string>(() => 'blob:mock-preview')
    const originalCreateObjectUrl = URL.createObjectURL
    const originalRevokeObjectUrl = URL.revokeObjectURL
    URL.createObjectURL = createSpy
    URL.revokeObjectURL = revokeSpy
    try {
      let failCount = 1
      server.use(
        http.post('/v1/uploads', () => {
          if (failCount > 0) {
            failCount -= 1
            return HttpResponse.json(
              { code: 'VALIDATION_FAILED', message: 'Rejected by virus scan' },
              { status: 422 },
            )
          }
          return HttpResponse.json(
            {
              id: 'upl_ok',
              name: 'replacement.png',
              size: 16,
              type: 'image/png',
              url: '/mock-uploads/upl_ok/replacement.png',
            },
            { status: 201 },
          )
        }),
      )

      const spy = vi.fn<(val: unknown) => void>()
      // Omit multiple -> single-file consistently
      const wrapper = mount(FormFileUploadField, {
        props: {
          id: 'single-replace-field',
          modelValue: null,
          config: FileUploadField.make('doc').label('Doc').valueMode('url').toConfig(),
          'onUpdate:modelValue': spy,
        },
        global: { plugins: [i18n] },
      })

      const input = wrapper.find('input[type="file"]')
      expect(input.attributes('multiple')).toBeUndefined()

      const firstFile = new File(['bad'], 'first.png', { type: 'image/png' })
      setInputFiles(input.element as HTMLInputElement, [firstFile])
      await input.trigger('change')

      await vi.waitFor(() => {
        expect(wrapper.text()).toContain('Rejected by virus scan')
        expect(
          wrapper.find(`button[aria-label="${i18n.global.t('form.uploadRetry')}"]`).exists(),
        ).toBe(true)
      })

      // Replacing errored single file directly should succeed without blocking & clear prior error
      const replacement = new File(['good'], 'replacement.png', { type: 'image/png' })
      setInputFiles(input.element as HTMLInputElement, [replacement])
      await input.trigger('change')

      await vi.waitFor(() => {
        expect(spy).toHaveBeenCalledWith('/mock-uploads/upl_ok/replacement.png')
      })
      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-preview')

      // Trigger another error and cancel -> stale alert clears cleanly
      failCount = 1
      setInputFiles(input.element as HTMLInputElement, [firstFile])
      await input.trigger('change')
      await vi.waitFor(() => {
        expect(
          wrapper.find(`button[aria-label="${i18n.global.t('actions.cancel')}"]`).exists(),
        ).toBe(true)
      })
      await wrapper.find(`button[aria-label="${i18n.global.t('actions.cancel')}"]`).trigger('click')
      await nextTick()
      expect(wrapper.text()).not.toContain('Rejected by virus scan')

      wrapper.unmount()
    } finally {
      URL.createObjectURL = originalCreateObjectUrl
      URL.revokeObjectURL = originalRevokeObjectUrl
    }
  })

  it('supports autoProceed: false manual upload queue and disabled guards', async () => {
    const spy = vi.fn<(val: unknown) => void>()
    const destroySpy = vi.spyOn(Uppy.prototype, 'destroy')
    const headerFn = vi.fn<(file: File) => Record<string, string>>((file) => ({
      'X-File-Name': file.name,
    }))

    const wrapper = mount(FormFileUploadField, {
      props: {
        id: 'manual-upload',
        modelValue: null,
        disabled: false,
        config: FileUploadField.make('manual')
          .label('Manual')
          .autoProceed(false)
          .multiple(false)
          .headers(headerFn)
          .toConfig(),
        'onUpdate:modelValue': spy,
      },
      global: { plugins: [i18n] },
    })

    const input = wrapper.find('input[type="file"]')
    const doc = new File(['hello'], 'manual.pdf', { type: 'application/pdf' })
    setInputFiles(input.element as HTMLInputElement, [doc])
    await input.trigger('change')
    await flushPromises()

    expect(spy).not.toHaveBeenCalled()
    const startBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes(i18n.global.t('form.uploadStart')))
    expect(startBtn?.exists()).toBe(true)

    await startBtn!.trigger('click')
    await vi.waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(1)
    })
    expect(headerFn).toHaveBeenCalled()

    // Disabled guard prevents removal & hides error noise
    await wrapper.setProps({ disabled: true, modelValue: spy.mock.calls[0]?.[0] })
    const deleteBtn = wrapper.find(`button[aria-label="${i18n.global.t('actions.delete')}"]`)
    expect(deleteBtn.attributes('disabled')).toBeDefined()

    wrapper.unmount()
    expect(destroySpy).toHaveBeenCalledTimes(1)
  })

  it('rejects oversized uploads with 413 REQUEST_TOO_LARGE in MSW /v1/uploads handler', async () => {
    const oversized = new File([new Uint8Array(MAX_MOCK_UPLOAD_BYTES + 1)], 'oversized.bin', {
      type: 'application/octet-stream',
    })

    await expect(uploadFileWithUppy(oversized, { endpoint: '/uploads' })).rejects.toThrow(
      String(MAX_MOCK_UPLOAD_BYTES),
    )
  })

  it('commits URLs returned by a custom onUpload implementation instead of XHR upload', async () => {
    const onUpload = vi.fn<(file: File) => Promise<string>>(async () => '/cdn/uploaded-logo.png')
    const spy = vi.fn<(val: unknown) => void>()

    const wrapper = mount(FormFileUploadField, {
      props: {
        id: 'custom-upload-field',
        modelValue: null,
        config: FileUploadField.make('logo')
          .label('Logo')
          .valueMode('url')
          .onUpload(onUpload)
          .toConfig(),
        'onUpdate:modelValue': spy,
      },
      global: { plugins: [i18n] },
    })

    const input = wrapper.find('input[type="file"]')
    const logo = new File(['logo'], 'logo.png', { type: 'image/png' })
    setInputFiles(input.element as HTMLInputElement, [logo])
    await input.trigger('change')

    await vi.waitFor(() => {
      expect(spy).toHaveBeenCalledWith('/cdn/uploaded-logo.png')
    })
    expect(onUpload).toHaveBeenCalledTimes(1)
    expect(onUpload.mock.calls[0]?.[0]?.name).toBe('logo.png')

    wrapper.unmount()
  })

  it('renders Tiptap v3 RichEditor with id/aria-invalid/minHeightClass on .tiptap, LinkPopover, TableKit, image upload, and disabled guard', async () => {
    const htmlSpy = vi.fn<(val: unknown) => void>()
    const configRef = shallowRef(
      RichEditorField.make('content')
        .label('Content')
        .maxLength(500)
        .minHeightClass('min-h-64')
        .enableTables()
        .toConfig(),
    )

    const destroySpy = vi.spyOn(Editor.prototype, 'destroy')
    const wrapper = mount(FormRichEditorField, {
      attachTo: document.body,
      props: {
        id: 'rich-tiptap',
        modelValue: '<p>Initial body</p><img src="data:image/png;base64,iVBORw0KGgo=" />',
        invalid: true,
        config: configRef.value,
        'onUpdate:modelValue': htmlSpy,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()
    await nextTick()

    const tiptapEl = wrapper.find('.tiptap')
    expect(tiptapEl.attributes('id')).toBe('rich-tiptap')
    expect(tiptapEl.attributes('aria-invalid')).toBe('true')
    expect(tiptapEl.classes()).toContain('min-h-64')
    expect(tiptapEl.text()).toContain('Initial body')
    // allowBase64: false blocks base64 raster data URIs on HTML parse
    expect(wrapper.find('.tiptap img').exists()).toBe(false)
    expect(wrapper.text()).toContain('12 / 500')

    // Bold toggle updates reactive toolbar state
    const boldBtn = wrapper.find(`button[aria-label="${i18n.global.t('form.editorBold')}"]`)
    await boldBtn.trigger('click')
    await vi.waitFor(() => {
      expect(boldBtn.attributes('aria-pressed')).toBe('true')
    })

    // Upload image inside Tiptap toolbar via shared Uppy helper -> MSW /v1/uploads
    const imageInput = wrapper.find('input[type="file"][accept*="image/png"]')
    const imgFile = new File(['img-bytes'], 'diagram.png', { type: 'image/png' })
    setInputFiles(imageInput.element as HTMLInputElement, [imgFile])
    await imageInput.trigger('change')

    await vi.waitFor(() => {
      expect(wrapper.find('.tiptap img').exists()).toBe(true)
    })
    expect(wrapper.find('.tiptap img').attributes('src')).toContain(
      'data:image/svg+xml;charset=utf-8,',
    )

    // Re-feeding HTML with safe SVG mock data URL keeps image intact
    const emittedHtml = String(htmlSpy.mock.calls.at(-1)?.[0] ?? '')
    await wrapper.setProps({ modelValue: emittedHtml })
    await flushPromises()
    expect(wrapper.find('.tiptap img').exists()).toBe(true)

    // TableKit commands (insert / addColumnAfter / addRowAfter / deleteColumn / deleteRow / deleteTable)
    const tableTrigger = wrapper.find(`button[aria-label="${i18n.global.t('form.editorTable')}"]`)
    await clickTableMenuItem(tableTrigger, 'form.editorInsertTable')
    expect(wrapper.find('.tiptap table').exists()).toBe(true)
    expect(wrapper.findAll('.tiptap table tr')).toHaveLength(3)
    expect(
      wrapper.findAll('.tiptap table tr:first-child th, .tiptap table tr:first-child td'),
    ).toHaveLength(3)

    await clickTableMenuItem(tableTrigger, 'form.editorAddRow')
    expect(wrapper.findAll('.tiptap table tr')).toHaveLength(4)

    await clickTableMenuItem(tableTrigger, 'form.editorDeleteRow')
    expect(wrapper.findAll('.tiptap table tr')).toHaveLength(3)

    await clickTableMenuItem(tableTrigger, 'form.editorAddColumn')
    expect(
      wrapper.findAll('.tiptap table tr:first-child th, .tiptap table tr:first-child td'),
    ).toHaveLength(4)

    await clickTableMenuItem(tableTrigger, 'form.editorDeleteColumn')
    expect(
      wrapper.findAll('.tiptap table tr:first-child th, .tiptap table tr:first-child td'),
    ).toHaveLength(3)

    await clickTableMenuItem(tableTrigger, 'form.editorDeleteTable')
    expect(wrapper.find('.tiptap table').exists()).toBe(false)

    // FileHandler paste image triggers uploadFileWithUppy and inserts image
    const tiptapEditor = wrapper.find('.tiptap')
    const pasteFile = new File(['pasted'], 'pasted-shot.png', { type: 'image/png' })
    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as Event & {
      clipboardData: {
        items: unknown[]
        files: File[]
        types: string[]
        getData: (type: string) => string
      }
    }
    Object.defineProperty(pasteEvent, 'clipboardData', {
      value: {
        files: [pasteFile],
        items: [
          {
            kind: 'file',
            type: pasteFile.type,
            getAsFile: () => pasteFile,
          },
        ],
        types: ['Files'],
        getData: () => '',
      },
    })
    tiptapEditor.element.dispatchEvent(pasteEvent)
    await vi.waitFor(() => {
      expect(wrapper.findAll('.tiptap img').length).toBeGreaterThanOrEqual(2)
    })

    // LinkPopover validation rejects javascript: & scheme-less bare domains, accepts https://
    await wrapper.find(`button[aria-label="${i18n.global.t('form.editorLink')}"]`).trigger('click')
    await flushPromises()
    await nextTick()
    const linkInput = document.body.querySelector(
      `input[aria-label="${i18n.global.t('form.editorLink')}"]`,
    ) as HTMLInputElement
    expect(linkInput).not.toBeNull()
    linkInput.value = 'javascript:alert(1)'
    linkInput.dispatchEvent(new Event('input'))
    await nextTick()
    linkInput.form?.dispatchEvent(new Event('submit', { cancelable: true }))
    await nextTick()
    expect(linkInput.getAttribute('aria-invalid')).toBe('true')
    expect(document.body.textContent).toContain(i18n.global.t('form.editorLinkInvalid'))

    linkInput.value = 'example.com/guide'
    linkInput.dispatchEvent(new Event('input'))
    await nextTick()
    linkInput.form?.dispatchEvent(new Event('submit', { cancelable: true }))
    await nextTick()
    expect(linkInput.getAttribute('aria-invalid')).toBe('true')

    linkInput.value = 'https://example.com/guide'
    linkInput.dispatchEvent(new Event('input'))
    await nextTick()
    linkInput.form?.dispatchEvent(new Event('submit', { cancelable: true }))
    await nextTick()
    expect(document.body.textContent).not.toContain(i18n.global.t('form.editorLinkInvalid'))

    // Disabled mode blocks image upload input & makes editor non-editable
    await wrapper.setProps({ disabled: true })
    await nextTick()
    expect(wrapper.find('.tiptap').attributes('contenteditable')).toBe('false')
    expect(boldBtn.attributes('disabled')).toBeDefined()

    wrapper.unmount()
    expect(destroySpy).toHaveBeenCalledTimes(1)
  })

  it('disables TableKit extension cleanly when enableTables is false', async () => {
    const wrapper = mount(FormRichEditorField, {
      attachTo: document.body,
      props: {
        id: 'rich-no-tables',
        modelValue: '<table><tr><th>H</th></tr><tr><td>C</td></tr></table>',
        config: RichEditorField.make('plainRich')
          .label('Plain Rich')
          .enableTables(false)
          .toConfig(),
      },
      global: { plugins: [i18n] },
    })
    await flushPromises()
    await nextTick()

    expect(wrapper.find(`button[aria-label="${i18n.global.t('form.editorTable')}"]`).exists()).toBe(
      false,
    )
    expect(wrapper.find('.tiptap table').exists()).toBe(false)
    wrapper.unmount()
  })

  it('supports Tiptap v3 Markdown GFM tables, XSS stripping, bidirectional sync, and over-limit external sync', async () => {
    const mdSpy = vi.fn<(val: string) => void>()
    const initialMd = [
      '# Release Notes',
      '',
      '- [x] Ship Uppy v6',
      '- [ ] Ship Tiptap v3',
      '',
      '| Item | Status |',
      '| --- | --- |',
      '| Upload | Ready |',
      '',
      '[xss](javascript:alert(1)) ![bad](javascript:alert(1))',
    ].join('\n')

    const wrapper = mount(FormMarkdownField, {
      attachTo: document.body,
      props: {
        id: 'md-tiptap',
        modelValue: initialMd,
        config: MarkdownField.make('notes').label('Notes').maxLength(30).toConfig(),
        'onUpdate:modelValue': mdSpy,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()
    await nextTick()

    expect(wrapper.find('.tiptap h1').text()).toBe('Release Notes')
    expect(wrapper.findAll('.tiptap ul[data-type="taskList"] li')).toHaveLength(2)
    expect(wrapper.find('.tiptap table').exists()).toBe(true)
    // XSS link & image must not render in DOM
    expect(wrapper.find('.tiptap a').exists()).toBe(false)
    expect(wrapper.find('.tiptap img').exists()).toBe(false)

    // Switch to split mode -> external over-limit content still syncs into WYSIWYG without silent drop
    await wrapper.find(`button[aria-label="${i18n.global.t('form.editorSplit')}"]`).trigger('click')
    await nextTick()

    const longUpdate = '## Long External Heading Over Thirty Characters Now'
    const textarea = wrapper.find('textarea')
    await textarea.setValue(longUpdate)
    expect(mdSpy.mock.calls.at(-1)?.[0]).toBe(longUpdate)

    await wrapper.setProps({ modelValue: longUpdate })
    await flushPromises()
    await nextTick()
    expect(wrapper.find('.tiptap h2').text()).toBe(
      'Long External Heading Over Thirty Characters Now',
    )

    wrapper.unmount()
  })
})
