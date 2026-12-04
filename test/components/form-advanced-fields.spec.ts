import { nextTick, shallowRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { Sparkles, Type } from '@lucide/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  readSortableReorder,
  reorderArrayItem,
  type SortableDragEndEvent,
} from '@/components/form/sortable/sortable-utils'
import {
  BuilderBlock,
  BuilderField,
  Callout,
  CheckboxListField,
  CodeField,
  ColorPickerField,
  ComboboxField,
  DatePickerField,
  Fieldset,
  FileUploadField,
  Flex,
  FormBuilderField,
  FormComboboxField,
  FormKeyValueField,
  FormRepeaterField,
  FormSelectField,
  HiddenField,
  KeyValueField,
  MarkdownField,
  RadioField,
  RepeaterField,
  RichEditorField,
  SchemaForm,
  SelectField,
  SliderField,
  TextInput,
  ToggleButtonsField,
  ToggleField,
  type FormSchemaInput,
  type FormValues,
} from '@/components/form'
import SortableItemRow from '@/components/form/sortable/SortableItemRow.vue'
import SortableListContainer from '@/components/form/sortable/SortableListContainer.vue'
import FormCodeField from '@/components/form/fields/FormCodeField.vue'
import FormFileUploadField from '@/components/form/fields/FormFileUploadField.vue'
import FormMarkdownField from '@/components/form/fields/FormMarkdownField.vue'
import { i18n } from '@/locales'

describe('Filament 5 Complete Form Fields & Reactive Layouts', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('renders Fieldset/Flex/Callout layouts, respects operation visibleOn/hiddenOn, triggers suffixAction and reactive onValueChange', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()

    const schema: FormSchemaInput<FormValues>[] = [
      Callout.make('配置说明').description('编辑模式下自动锁定编号，新建模式显示生成按钮。'),
      Fieldset.make('基础控制区')
        .columns(2)
        .schema([
          TextInput.make('secret')
            .label('密钥')
            .password()
            .suffixAction({
              icon: Sparkles,
              tooltip: '生成默认密钥',
              onClick: ({ setValue }) => setValue('SEC-999'),
            }),
          TextInput.make('sourceName')
            .label('名称')
            .onValueChange(({ value, setFieldValue }) => {
              setFieldValue('slugPreview', String(value ?? '').toLowerCase())
            }),
          TextInput.make('slugPreview').label('自动派生 Slug'),
          TextInput.make('createOnlyNote').label('仅新建可见说明').visibleOn('create'),
          TextInput.make('editOnlyAudit').label('仅编辑可见审计').hiddenOn('create'),
          HiddenField.make('tenantId'),
        ]),
      Flex.make({ from: 'sm' }).schema([
        SliderField.make('discountRange').label('折扣区间').range().min(0).max(100).unit('%'),
        ColorPickerField.make('brandColor').label('主题色').swatches(['#3b82f6', '#10b981']),
      ]),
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
    expect((wrapper.find('input[id$="slugPreview"]').element as HTMLInputElement).value).toBe('pro-plan')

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
    const schema: FormSchemaInput<FormValues>[] = [
      CheckboxListField.make('features')
        .label('启用特性')
        .searchable()
        .bulkToggleable()
        .options([
          { label: 'Vue 3', value: 'vue', description: '响应式核心' },
          { label: 'TypeScript', value: 'ts', description: '类型检查' },
        ]),
      RadioField.make('plan')
        .label('部署模式')
        .cards()
        .options([
          { label: '云托管', value: 'cloud' },
          { label: '私有化', value: 'onprem' },
        ]),
      ToggleButtonsField.make('channels')
        .label('分发渠道')
        .multiple()
        .options([
          { label: 'Web', value: 'web' },
          { label: 'Mobile', value: 'mobile' },
        ]),
      DatePickerField.make('period').label('活动周期').mode('range').clearable(),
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
    const selectAllBtn = wrapper.findAll('button').find((b) => b.text() === i18n.global.t('form.selectAll'))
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
        config: KeyValueField.make('meta').label('Meta').reorderable().toConfig(),
        'onUpdate:modelValue': kvSpy,
      },
      global: { plugins: [i18n] },
    })

    const addRowBtn = kvWrapper.findAll('button').find((b) => b.text().includes(i18n.global.t('form.addRow')))
    await addRowBtn!.trigger('click')
    const keyInputs = kvWrapper.findAll('input')
    // Existing row + new row = 4 inputs (2 keys, 2 values)
    expect(keyInputs).toHaveLength(4)
    expect(kvWrapper.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`)).toHaveLength(2)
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
        config: FileUploadField.make('avatar').label('Avatar').maxSizeKb(1).toConfig(),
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

    const codeSpy = vi.fn<(val: unknown) => void>()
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
    const blocks = [
      BuilderBlock.make('heading')
        .label('标题区块')
        .icon(Type)
        .defaultData(() => ({ text: '默认标题' }))
        .schema([TextInput.make('text').label('标题内容')]),
    ]

    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const wrapper = mount(SchemaForm, {
      attachTo: document.body,
      props: {
        schema: [
          BuilderField.make('sections').label('内容区块').cloneable().collapsible().blocks(blocks),
          RepeaterField.make('tags')
            .label('配置项')
            .reorderable()
            .cloneable()
            .collapsible()
            .defaultItem(() => ({ code: 'NEW' }))
            .schema([TextInput.make('code').label('代码')]),
          RichEditorField.make('summary').label('富文本摘要'),
          MarkdownField.make('docs').label('文档说明'),
          CodeField.make('script').label('脚本配置'),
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
    const cloneBlockBtn = builderComp.find(`button[aria-label="${i18n.global.t('form.cloneItem')}"]`)
    await cloneBlockBtn.trigger('click')
    await flushPromises()
    expect(builderComp.text()).toContain('#2')

    const repeaterComp = wrapper.findComponent(FormRepeaterField)
    const cloneRowBtn = repeaterComp.find(`button[aria-label="${i18n.global.t('form.cloneItem')}"]`)
    await cloneRowBtn.trigger('click')
    await flushPromises()
    expect(repeaterComp.text()).toContain('#2')
    expect(repeaterComp.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`)).toHaveLength(2)
    expect(builderComp.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`)).toHaveLength(2)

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
    const repeaterDeleteBtns = repeaterComp.findAll(`button[aria-label="${i18n.global.t('actions.delete')}"]`)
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
          RepeaterField.make('ingredients')
            .label('Ingredients')
            .compact()
            .reorderable()
            .columns(1)
            .defaultItem(() => ({ name: 'Gamma' }))
            .schema([TextInput.make('name').label('Name')]),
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
    const dragHandles = repeaterComp.findAll(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`)
    expect(dragHandles).toHaveLength(2)

    const moveDownButtons = repeaterComp.findAll(`button[aria-label="${i18n.global.t('table.moveDown')}"]`)
    await moveDownButtons[0]!.trigger('click')
    await compactWrapper.find('form').trigger('submit')
    await flushPromises()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]?.ingredients).toEqual([{ name: 'Beta' }, { name: 'Alpha' }])
    compactWrapper.unmount()
  })

  it('keeps KeyValue blank/duplicate rows and structure errors inside SchemaForm without nested Field', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const wrapper = mount(SchemaForm, {
      props: {
        schema: [KeyValueField.make('meta').label('Meta')],
        defaultValues: { meta: { env: 'prod' } },
        onSubmit,
      },
      global: { plugins: [i18n] },
    })
    await flushPromises()

    const kvComp = wrapper.findComponent(FormKeyValueField)
    // Only FormFieldShell owns <div data-slot="field"> — FormKeyValueField must not nest another <Field>
    expect(wrapper.findAll('[data-slot="field"]')).toHaveLength(1)

    const addRowBtn = kvComp.findAll('button').find((b) => b.text().includes(i18n.global.t('form.addRow')))
    await addRowBtn!.trigger('click')
    await flushPromises()

    // Blank row survives & typing duplicate key surfaces a single error from FormFieldShell
    const inputs = kvComp.findAll('input')
    expect(inputs).toHaveLength(4)
    await inputs[2]!.setValue('env')
    await flushPromises()

    expect(kvComp.findAll('input')).toHaveLength(4)
    expect(wrapper.findAll('[data-slot="field-error"]')).toHaveLength(1)
    expect(wrapper.text()).toContain(i18n.global.t('form.duplicateKeyError'))

    // Submitting while duplicate key exists must be blocked
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(onSubmit).not.toHaveBeenCalled()

    // Resolving duplicate key clears error
    await inputs[2]!.setValue('region')
    await flushPromises()
    expect(wrapper.findAll('[data-slot="field-error"]')).toHaveLength(0)
    wrapper.unmount()
  })

  it('supports FormSubFieldGrid debounced onValueChange with latest rowValues, subfield clearOnHide, dynamic SortableItemRow reorderable, empty Select nullableLabel, and Combobox async option cache', async () => {
    vi.useFakeTimers()
    try {
      const capturedRowSnapshots: FormValues[] = []
      const onSubmit = vi.fn<(vals: FormValues) => void>()

      const wrapper = mount(SchemaForm, {
        props: {
          schema: [
            RepeaterField.make('lines')
              .label('Lines')
              .defaultItem(() => ({ qty: 1, note: '', showNote: true, summary: '' }))
              .schema([
                TextInput.make('qty')
                  .label('Qty')
                  .debounce(150)
                  .onValueChange(({ values, setFieldValue }) => {
                    capturedRowSnapshots.push({ ...values })
                    setFieldValue('summary', `${values.qty}x${values.tag}`)
                  }),
                TextInput.make('tag').label('Tag'),
                ToggleField.make('showNote').label('Show Note'),
                TextInput.make('note')
                  .label('Note')
                  .hidden((vals) => !vals.showNote)
                  .clearOnHide(),
                TextInput.make('summary').label('Summary'),
              ]),
          ],
          defaultValues: {
            lines: [{ qty: '2', tag: 'init', showNote: true, note: 'keep-until-hidden', summary: '' }],
          },
          onSubmit,
        },
        global: { plugins: [i18n] },
      })
      await flushPromises()

      const qtyInput = wrapper.find('input[id$="-lines-0-qty"]')
      const tagInput = wrapper.find('input[id$="-lines-0-tag"]')
      await qtyInput.setValue('5')
      await tagInput.setValue('updated')
      vi.advanceTimersByTime(160)
      await flushPromises()

      expect(capturedRowSnapshots).toHaveLength(1)
      expect(capturedRowSnapshots[0]?.tag).toBe('updated')
      expect((wrapper.find('input[id$="-lines-0-summary"]').element as HTMLInputElement).value).toBe('5xupdated')

      // Toggle showNote off -> note clears via clearOnHide
      const toggleBtn = wrapper.find('button[role="switch"]')
      await toggleBtn.trigger('click')
      await flushPromises()
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(onSubmit).toHaveBeenCalledTimes(1)
      const submittedLines = onSubmit.mock.calls[0]?.[0]?.lines as FormValues[] | undefined
      expect(submittedLines?.[0]?.note).toBeUndefined()
      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }

    // Dynamic reorderable toggle on SortableListContainer + SortableItemRow
    const reorderableRef = shallowRef(false)
    const sortableWrapper = mount(
      {
        components: { SortableListContainer, SortableItemRow },
        setup: () => ({ reorderableRef }),
        template: `
          <SortableListContainer :reorderable="reorderableRef">
            <SortableItemRow item-id="row-1" :index="0" :can-drag="reorderableRef">
              <div>Row 1</div>
            </SortableItemRow>
          </SortableListContainer>
        `,
      },
      { global: { plugins: [i18n] } },
    )
    expect(sortableWrapper.find(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`).exists()).toBe(false)
    reorderableRef.value = true
    await nextTick()
    expect(sortableWrapper.find(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`).exists()).toBe(true)
    reorderableRef.value = false
    await nextTick()
    expect(sortableWrapper.find(`button[aria-label="${i18n.global.t('form.dragToReorder')}"]`).exists()).toBe(false)
    sortableWrapper.unmount()

    // SelectField renders nullableLabel even when options array is empty
    const emptySelectWrapper = mount(FormSelectField, {
      attachTo: document.body,
      props: {
        id: 'empty-sel',
        modelValue: null,
        values: {},
        config: SelectField.make('empty').label('Empty').nullableLabel('Clear Choice').options([]).toConfig(),
      },
      global: { plugins: [i18n] },
    })
    await emptySelectWrapper.find('button[role="combobox"]').trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Clear Choice')
    emptySelectWrapper.unmount()

    // ComboboxField caches selected option label when async query changes
    const allUsers = [
      { value: 'u1', label: 'Alice Chen' },
      { value: 'u2', label: 'Bob Wang' },
    ]
    const fetchSpy = vi.fn<(query: string) => Promise<typeof allUsers>>(async (query) => {
      const q = query.trim().toLowerCase()
      return q ? allUsers.filter((u) => u.label.toLowerCase().includes(q)) : allUsers
    })
    const comboWrapper = mount(FormComboboxField, {
      attachTo: document.body,
      props: {
        id: 'async-combo',
        modelValue: 'u1',
        values: { otherField: 'initial' },
        config: ComboboxField.make('assignee').label('Assignee').asyncOptions(fetchSpy).toConfig(),
      },
      global: { plugins: [i18n] },
    })
    await vi.waitFor(() => {
      expect(comboWrapper.find('button[role="combobox"]').text()).toContain('Alice Chen')
    })
    expect(fetchSpy).toHaveBeenCalledTimes(1)

    // Mutating unrelated fields in form values must NOT cancel or re-trigger asyncOptions
    await comboWrapper.setProps({ values: { otherField: 'changed' } })
    await flushPromises()
    await new Promise((r) => setTimeout(r, 250))
    expect(fetchSpy).toHaveBeenCalledTimes(1)

    await comboWrapper.find('button[role="combobox"]').trigger('click')
    await flushPromises()
    const cmdInput = document.body.querySelector('input') as HTMLInputElement | null
    expect(cmdInput).not.toBeNull()
    cmdInput!.value = 'Bob'
    cmdInput!.dispatchEvent(new Event('input'))
    await flushPromises()
    await new Promise((r) => setTimeout(r, 250))
    await flushPromises()

    // Even though current asyncOptions result only contains Bob Wang, trigger keeps cached "Alice Chen"
    expect(comboWrapper.find('button[role="combobox"]').text()).toContain('Alice Chen')
    comboWrapper.unmount()
  })
})
