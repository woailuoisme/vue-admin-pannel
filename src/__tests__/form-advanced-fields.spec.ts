import { nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { Sparkles, Type } from '@lucide/vue'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  readSortableReorder,
  reorderArrayItem,
  type SortableDragEndEvent,
} from '@/components/form/fields/sortable-utils'
import {
  builderField,
  checkboxList,
  codeEditor,
  colorPicker,
  datePicker,
  fileUpload,
  formCallout,
  formFieldset,
  formFlex,
  FormBuilderField,
  FormCodeField,
  FormFileUploadField,
  FormKeyValueField,
  FormMarkdownField,
  FormRepeaterField,
  hiddenField,
  keyValueField,
  markdownEditor,
  radioField,
  repeater,
  richEditor,
  SchemaForm,
  sliderField,
  textInput,
  toggleButtons,
  type BuilderBlockConfig,
  type FormSchemaNode,
  type FormValues,
} from '@/components/form'
import { i18n } from '@/locales'

describe('Filament 5 Complete Form Fields & Reactive Layouts', () => {
  beforeAll(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserverMock {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    if (typeof document !== 'undefined' && typeof document.getAnimations !== 'function') {
      Object.defineProperty(document, 'getAnimations', {
        value: () => [],
        configurable: true,
      })
    }
    if (typeof Element !== 'undefined') {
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
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('renders Fieldset/Flex/Callout layouts, respects operation visibleOn/hiddenOn, triggers suffixAction and reactive onValueChange', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()

    const schema: FormSchemaNode<FormValues>[] = [
      formCallout({
        title: '配置说明',
        description: '编辑模式下自动锁定编号，新建模式显示生成按钮。',
      }),
      formFieldset({
        label: '基础控制区',
        columns: 2,
        children: [
          textInput({
            name: 'secret',
            label: '密钥',
            type: 'password',
            revealable: true,
            suffixAction: {
              icon: Sparkles,
              tooltip: '生成默认密钥',
              onClick: ({ setValue }) => setValue('SEC-999'),
            },
          }),
          textInput({
            name: 'sourceName',
            label: '名称',
            onValueChange: ({ value, setFieldValue }) => {
              setFieldValue('slugPreview', String(value ?? '').toLowerCase())
            },
          }),
          textInput({
            name: 'slugPreview',
            label: '自动派生 Slug',
          }),
          textInput({
            name: 'createOnlyNote',
            label: '仅新建可见说明',
            visibleOn: 'create',
          }),
          textInput({
            name: 'editOnlyAudit',
            label: '仅编辑可见审计',
            hiddenOn: 'create',
          }),
          hiddenField({ name: 'tenantId' }),
        ],
      }),
      formFlex({
        from: 'sm',
        children: [
          sliderField({
            name: 'discountRange',
            label: '折扣区间',
            range: true,
            min: 0,
            max: 100,
            unit: '%',
          }),
          colorPicker({
            name: 'brandColor',
            label: '主题色',
            swatches: ['#3b82f6', '#10b981'],
          }),
        ],
      }),
    ]

    const wrapper = mount(SchemaForm, {
      props: {
        schema,
        operation: 'create',
        inlineLabels: true,
        defaultValues: {
          secret: '',
          sourceName: '',
          slugPreview: '',
          createOnlyNote: '',
          editOnlyAudit: '',
          tenantId: 't_42',
          discountRange: [15, 75],
          brandColor: '#3b82f6',
        },
        onSubmit,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()

    expect(wrapper.text()).toContain('配置说明')
    expect(wrapper.text()).toContain('基础控制区')
    expect(wrapper.text()).toContain('15% – 75%')
    expect(wrapper.text()).toContain('仅新建可见说明')
    expect(wrapper.text()).not.toContain('仅编辑可见审计')

    // Click suffixAction to generate secret and test password revealable toggle
    const genBtn = wrapper.find('button[aria-label="生成默认密钥"]')
    expect(genBtn.exists()).toBe(true)
    await genBtn.trigger('click')
    await flushPromises()

    const secretInput = wrapper.find('input[id$="secret"]')
    expect((secretInput.element as HTMLInputElement).type).toBe('password')
    expect((secretInput.element as HTMLInputElement).value).toBe('SEC-999')

    const revealBtn = wrapper.find(`button[aria-label="${i18n.global.t('form.showPassword')}"]`)
    await revealBtn.trigger('click')
    expect((secretInput.element as HTMLInputElement).type).toBe('text')

    // Trigger onValueChange reactive propagation
    const sourceInput = wrapper.find('input[id$="sourceName"]')
    await sourceInput.setValue('PRO-PLAN')
    await flushPromises()
    expect((wrapper.find('input[id$="slugPreview"]').element as HTMLInputElement).value).toBe(
      'pro-plan',
    )

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      secret: 'SEC-999',
      slugPreview: 'pro-plan',
      tenantId: 't_42',
      discountRange: [15, 75],
    })
    wrapper.unmount()
  })

  it('supports CheckboxList search/bulk toggle, Radio cards, ToggleButtons, and Date range picker', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const schema: FormSchemaNode<FormValues>[] = [
      checkboxList({
        name: 'features',
        label: '启用特性',
        searchable: true,
        bulkToggleable: true,
        options: [
          { label: 'Vue 3', value: 'vue', description: '响应式核心' },
          { label: 'TypeScript', value: 'ts', description: '类型检查' },
        ],
      }),
      radioField({
        name: 'plan',
        label: '部署模式',
        cards: true,
        options: [
          { label: '云托管', value: 'cloud' },
          { label: '私有化', value: 'onprem' },
        ],
      }),
      toggleButtons({
        name: 'channels',
        label: '分发渠道',
        multiple: true,
        options: [
          { label: 'Web', value: 'web' },
          { label: 'Mobile', value: 'mobile' },
        ],
      }),
      datePicker({
        name: 'period',
        label: '活动周期',
        mode: 'range',
        clearable: true,
      }),
    ]

    const wrapper = mount(SchemaForm, {
      props: {
        schema,
        defaultValues: {
          features: ['vue'],
          plan: 'cloud',
          channels: ['web'],
          period: { start: '2026-05-01', end: '2026-05-07' },
        },
        onSubmit,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()
    expect(wrapper.text()).toContain('2026-05-01 ~ 2026-05-07')

    // Click bulk toggle "全选" -> selects all features
    const selectAllBtn = wrapper
      .findAll('button')
      .find((b) => b.text() === i18n.global.t('form.selectAll'))
    expect(selectAllBtn).toBeTruthy()
    await selectAllBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]?.features).toEqual(['vue', 'ts'])
    wrapper.unmount()
  })

  it('validates KeyValue duplicate keys, FileUpload size limits, Markdown safe preview, and CodeEditor tab indent', async () => {
    const kvSpy = vi.fn<(v: Record<string, string>) => void>()
    const kvWrapper = mount(FormKeyValueField, {
      props: {
        id: 'kv-test',
        modelValue: { env: 'prod' },
        config: keyValueField({ name: 'meta', label: 'Meta', reorderable: true }),
        'onUpdate:modelValue': kvSpy,
      },
      global: { plugins: [i18n] },
    })

    const addRowBtn = kvWrapper
      .findAll('button')
      .find((b) => b.text().includes(i18n.global.t('form.addRow')))
    await addRowBtn!.trigger('click')
    const keyInputs = kvWrapper.findAll('input')
    // Existing row + new row = 4 inputs (2 keys, 2 values)
    expect(keyInputs).toHaveLength(4)
    expect(
      kvWrapper.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`),
    ).toHaveLength(2)
    await keyInputs[2]!.setValue('env')
    expect(kvWrapper.text()).toContain(i18n.global.t('form.duplicateKeyError'))

    // Fix duplicate key -> reorder & delete row cleanly
    await keyInputs[2]!.setValue('region')
    await keyInputs[3]!.setValue('cn-east')
    const kvMoveUp = kvWrapper.findAll(`button[aria-label="${i18n.global.t('table.moveUp')}"]`)
    await kvMoveUp[1]!.trigger('click')
    expect(Object.keys(kvSpy.mock.calls.at(-1)?.[0] ?? {})).toEqual(['region', 'env'])

    const kvDeletes = kvWrapper.findAll(`button[aria-label="${i18n.global.t('actions.delete')}"]`)
    await kvDeletes[0]!.trigger('click')
    expect(kvSpy.mock.calls.at(-1)?.[0]).toEqual({ env: 'prod' })
    kvWrapper.unmount()

    const fileWrapper = mount(FormFileUploadField, {
      props: {
        id: 'upload-test',
        modelValue: null,
        config: fileUpload({ name: 'avatar', label: 'Avatar', maxSizeKb: 1 }),
      },
      global: { plugins: [i18n] },
    })
    const bigFile = new File(['x'.repeat(2048)], 'big.png', { type: 'image/png' })
    const fileInput = fileWrapper.find('input[type="file"]')
    Object.defineProperty(fileInput.element, 'files', { value: [bigFile], configurable: true })
    await fileInput.trigger('change')
    await flushPromises()
    expect(fileWrapper.text()).toContain(i18n.global.t('form.fileTooLarge', { size: 1 }))
    fileWrapper.unmount()

    const mdSpy = vi.fn<(val: string) => void>()
    const mdWrapper = mount(FormMarkdownField, {
      props: {
        id: 'md-test',
        modelValue: '**hello** [xss](javascript:alert(1))',
        config: { kind: 'markdown', name: 'body', label: 'Body' },
        'onUpdate:modelValue': mdSpy,
      },
      global: { plugins: [i18n] },
    })
    await flushPromises()
    await nextTick()
    expect(mdWrapper.find('strong').text()).toBe('hello')
    // Unsafe javascript: links are stripped completely at Markdown parse & render layers
    expect(mdWrapper.find('a').exists()).toBe(false)
    const sourceBtn = mdWrapper.find(`button[aria-label="${i18n.global.t('form.editorSource')}"]`)
    await sourceBtn.trigger('click')
    await nextTick()
    expect((mdWrapper.find('textarea').element as HTMLTextAreaElement).value).toContain('**hello**')
    mdWrapper.unmount()

    const codeSpy = vi.fn<(val: string) => void>()
    const codeWrapper = mount(FormCodeField, {
      props: {
        id: 'code-test',
        modelValue: 'const a = 1',
        config: { kind: 'code', name: 'snippet', label: 'Code', language: 'typescript' },
        'onUpdate:modelValue': codeSpy,
      },
      global: { plugins: [i18n] },
    })
    const codeTextarea = codeWrapper.find('textarea')
    ;(codeTextarea.element as HTMLTextAreaElement).setSelectionRange(0, 0)
    await codeTextarea.trigger('keydown', { key: 'Tab' })
    expect(codeSpy).toHaveBeenCalled()
    expect(codeSpy.mock.calls[0]?.[0]).toContain('  const a = 1')
    codeWrapper.unmount()
  })

  it('supports Builder polymorphic blocks and Repeater reorder/clone/collapse workflows', async () => {
    const blocks: BuilderBlockConfig[] = [
      {
        type: 'heading',
        label: '标题区块',
        icon: Type,
        defaultData: () => ({ text: '默认标题' }),
        fields: [textInput({ name: 'text', label: '标题内容' })],
      },
    ]

    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const wrapper = mount(SchemaForm, {
      attachTo: document.body,
      props: {
        schema: [
          builderField({
            name: 'sections',
            label: '内容区块',
            cloneable: true,
            collapsible: true,
            blocks,
          }),
          repeater({
            name: 'tags',
            label: '配置项',
            reorderable: true,
            cloneable: true,
            collapsible: true,
            defaultItem: () => ({ code: 'NEW' }),
            fields: [textInput({ name: 'code', label: '代码' })],
          }),
          richEditor({
            name: 'summary',
            label: '富文本摘要',
          }),
          markdownEditor({
            name: 'docs',
            label: '文档说明',
          }),
          codeEditor({
            name: 'script',
            label: '脚本配置',
          }),
        ],
        defaultValues: {
          sections: [{ type: 'heading', data: { text: '首屏标题' } }],
          tags: [{ code: 'A1' }],
          summary: '',
          docs: '',
          script: '',
        },
        onSubmit,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()

    const builderComp = wrapper.findComponent(FormBuilderField)
    const cloneBlockBtn = builderComp.find(
      `button[aria-label="${i18n.global.t('form.cloneItem')}"]`,
    )
    await cloneBlockBtn.trigger('click')
    await flushPromises()
    expect(builderComp.text()).toContain('#2')

    const repeaterComp = wrapper.findComponent(FormRepeaterField)
    const cloneRowBtn = repeaterComp.find(`button[aria-label="${i18n.global.t('form.cloneItem')}"]`)
    await cloneRowBtn.trigger('click')
    await flushPromises()
    expect(repeaterComp.text()).toContain('#2')
    expect(
      repeaterComp.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`),
    ).toHaveLength(2)
    expect(
      builderComp.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`),
    ).toHaveLength(2)

    // Repeater collapse toggles subfields visibility cleanly
    const collapseBtn = repeaterComp.findAll('button').find((b) => b.text().includes('#1'))
    expect(collapseBtn).toBeDefined()
    expect(repeaterComp.findAll('input')).toHaveLength(2)
    await collapseBtn!.trigger('click')
    expect(repeaterComp.findAll('input')).toHaveLength(1)
    await collapseBtn!.trigger('click')
    expect(repeaterComp.findAll('input')).toHaveLength(2)

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]?.sections).toHaveLength(2)
    expect(onSubmit.mock.calls[0]?.[0]?.tags).toHaveLength(2)

    // Delete second repeater item
    const repeaterDeleteBtns = repeaterComp.findAll(
      `button[aria-label="${i18n.global.t('actions.delete')}"]`,
    )
    await repeaterDeleteBtns[1]!.trigger('click')
    expect(repeaterComp.findAll('input')).toHaveLength(1)
    wrapper.unmount()
  })

  it('supports compact Repeater rail layout, explicit reorder buttons, drag handles, and reorderArrayItem boundaries', async () => {
    expect(reorderArrayItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(reorderArrayItem(['a', 'b'], 0, 0)).toBeNull()
    expect(reorderArrayItem(['a', 'b'], -1, 1)).toBeNull()
    expect(reorderArrayItem(['a', 'b'], 0, 5)).toBeNull()

    expect(
      readSortableReorder({
        canceled: true,
        operation: { source: null },
      } as unknown as SortableDragEndEvent),
    ).toBeNull()
    expect(
      readSortableReorder({
        canceled: false,
        operation: { source: { id: 'x', manager: null } },
      } as unknown as SortableDragEndEvent),
    ).toBeNull()

    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const compactWrapper = mount(SchemaForm, {
      attachTo: document.body,
      props: {
        schema: [
          repeater({
            name: 'ingredients',
            label: 'Ingredients',
            compact: true,
            reorderable: true,
            columns: 1,
            defaultItem: () => ({ name: 'Gamma' }),
            fields: [textInput({ name: 'name', label: 'Name' })],
          }),
        ],
        defaultValues: {
          ingredients: [{ name: 'Alpha' }, { name: 'Beta' }],
        },
        onSubmit,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()
    const repeaterComp = compactWrapper.findComponent(FormRepeaterField)

    // Compact mode renders left drag handles without top card titles (#1 / #2)
    expect(repeaterComp.text()).not.toContain('#1')
    const dragHandles = repeaterComp.findAll(
      `button[aria-label="${i18n.global.t('form.dragToReorder')}"]`,
    )
    expect(dragHandles).toHaveLength(2)

    const moveDownButtons = repeaterComp.findAll(
      `button[aria-label="${i18n.global.t('table.moveDown')}"]`,
    )
    await moveDownButtons[0]!.trigger('click')
    await compactWrapper.find('form').trigger('submit')
    await flushPromises()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]?.ingredients).toEqual([{ name: 'Beta' }, { name: 'Alpha' }])
    compactWrapper.unmount()
  })
})
