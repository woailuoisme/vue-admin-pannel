import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { format } from 'date-fns'
import {
  BuilderBlock,
  BuilderField,
  CheckboxField,
  CheckboxListField,
  ComboboxField,
  CustomField,
  DatePickerField,
  Grid,
  NumberInput,
  RadioField,
  RepeaterField,
  SchemaForm,
  Section,
  SelectField,
  Tab,
  Tabs,
  TagsField,
  TextareaInput,
  TextInput,
  ToggleButtonsField,
  ToggleField,
  useFormSchema,
  Wizard,
  WizardStep,
  type FormSchemaInput,
  type FormValues,
} from '@/components/form'
import { Action } from '@/components/action'
import { TextEntry } from '@/components/infolist'
import { parseSafeDate } from '@/lib/date'
import { i18n } from '@/locales'
import { ApiError } from '@/lib/api-error'

function queryUnsavedBar(): HTMLElement | null {
  return document.body.querySelector('[data-slot="unsaved-changes-bar"]') as HTMLElement | null
}

describe('SchemaForm & Filament 5 Form DSL', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
    document.body.innerHTML = ''
  })

  it('renders fields inside section/grid/tabs, reacts to hidden/disabled, and submits values', async () => {
    const submitted: FormValues[] = []
    const schema: FormSchemaInput<FormValues>[] = [
      Section.make('基础资料')
        .description('配置名称与开关')
        .columns(2)
        .schema([
          TextInput.make('code').label('编码').uppercase().prefix('SKU-').required(),
          NumberInput.make('count').label('数量').min(1).max(100),
          ToggleField.make('hasNote').label('填写备注').columnSpan('full'),
          TextareaInput.make('note')
            .label('备注说明')
            .hidden((vals) => !vals.hasNote)
            .columnSpan('full'),
        ]),
      Grid.make(2).schema([
        SelectField.make('role')
          .label('角色')
          .options([
            { label: '管理员', value: 'admin' },
            { label: '观察员', value: 'viewer' },
          ]),
        ComboboxField.make('region')
          .label('区域')
          .options([{ label: '华东', value: 'east' }]),
        CheckboxField.make('agree').label('同意协议'),
        DatePickerField.make('launchDate').label('上线日期'),
        TagsField.make('tags').label('标签'),
      ]),
      Tabs.make().tabs([
        Tab.make('extra')
          .label('扩展属性')
          .schema([
            TextInput.make('alias')
              .label('别名')
              .disabled((vals) => vals.role === 'viewer'),
          ]),
      ]),
    ]

    const wrapper = mount(SchemaForm, {
      props: {
        schema,
        defaultValues: {
          code: 'ab-1',
          count: 5,
          hasNote: false,
          note: '',
          role: 'viewer',
          region: 'east',
          agree: true,
          launchDate: '2026-05-01',
          tags: ['hot'],
          alias: 'demo',
        },
        onSubmit: (values) => {
          submitted.push(values)
        },
      },
      global: {
        plugins: [i18n],
      },
    })

    await flushPromises()

    expect(wrapper.text()).toContain('基础资料')
    expect(wrapper.text()).toContain('SKU-')
    // Hidden field '备注说明' is absent initially
    expect(wrapper.text()).not.toContain('备注说明')

    // Disabled reactive field in tab
    const aliasInput = wrapper.find('input[id$="alias"]')
    expect((aliasInput.element as HTMLInputElement).disabled).toBe(true)

    // Uppercase transform + submit
    const codeInput = wrapper.find('input[id$="code"]')
    await codeInput.setValue('key-09')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(submitted).toHaveLength(1)
    expect(submitted[0]?.code).toBe('KEY-09')
    wrapper.unmount()
  })

  it('supports Repeater item add/remove and Wizard per-step validation blocking', async () => {
    const onSubmit = vi.fn<(values: FormValues) => void>()
    const validationSchema = z.object({
      title: z.string().trim().min(2, '标题至少 2 个字符'),
      items: z
        .array(
          z.object({
            name: z.string().trim().min(1, '请填写名称'),
          }),
        )
        .min(1),
    })

    const schema: FormSchemaInput<FormValues>[] = [
      Wizard.make()
        .submitLabel('完成提交')
        .steps([
          WizardStep.make('step1')
            .label('第一步')
            .validateFields(['title'])
            .schema([TextInput.make('title').label('方案标题').required()]),
          WizardStep.make('step2')
            .label('第二步')
            .schema([
              RepeaterField.make('items')
                .label('明细列表')
                .addLabel('新增明细')
                .minItems(1)
                .maxItems(3)
                .defaultItem(() => ({ name: '' }))
                .schema([TextInput.make('name').label('条目名称')]),
            ]),
        ]),
    ]

    const wrapper = mount(SchemaForm, {
      props: {
        schema,
        defaultValues: {
          title: '',
          items: [{ name: '第一项' }],
        },
        validationSchema,
        onSubmit,
      },
      global: {
        plugins: [i18n],
      },
    })

    await flushPromises()

    // Try clicking "下一步" while title is empty -> should remain on step 1 and show error
    const nextButton = wrapper.findAll('button').find((btn) => btn.text().includes(i18n.global.t('form.nextStep')))
    expect(nextButton).toBeTruthy()
    await nextButton!.trigger('click')
    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('标题至少 2 个字符')
    expect(wrapper.text()).not.toContain('明细列表')
    expect(wrapper.html()).toContain('bg-destructive')

    // Fill title and advance to step 2
    await wrapper.find('input').setValue('春季促销方案')
    await nextButton!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('明细列表')
    expect(wrapper.html()).not.toContain('bg-destructive')

    // Add one repeater row via "新增明细" button
    const addBtn = wrapper.findAll('button').find((btn) => btn.text().includes('新增明细'))
    expect(addBtn).toBeTruthy()
    await addBtn!.trigger('click')
    await flushPromises()

    const lineInputs = wrapper.findAll('input')
    expect(lineInputs).toHaveLength(2)
    await lineInputs[1]!.setValue('第二项')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      title: '春季促销方案',
      items: [{ name: '第一项' }, { name: '第二项' }],
    })
    wrapper.unmount()
  })

  it('blocks advancing while the previous step transition is still leaving', async () => {
    const schema: FormSchemaInput<FormValues>[] = [
      Wizard.make().steps([
        WizardStep.make('step1')
          .label('第一步')
          .schema([TextInput.make('a').label('A')]),
        WizardStep.make('step2')
          .label('第二步')
          .schema([TextInput.make('b').label('步骤二字段')]),
        WizardStep.make('step3')
          .label('第三步')
          .schema([TextInput.make('c').label('步骤三字段')]),
      ]),
    ]

    const wrapper = mount(SchemaForm, {
      props: {
        schema,
        defaultValues: { a: 'x', b: 'y', c: 'z' },
      },
      global: {
        plugins: [i18n],
      },
    })

    await flushPromises()
    const nextButton = () =>
      wrapper.findAll('button').find((btn) => btn.text().includes(i18n.global.t('form.nextStep')))

    await nextButton()!.trigger('click')
    await flushPromises()
    // 切换过渡尚未结束时的第二次点击应被导航锁拦截
    await nextButton()!.trigger('click')
    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('步骤二字段')
    expect(wrapper.text()).not.toContain('步骤三字段')
    wrapper.unmount()
  })

  it('maps 422 ApiError serverErrors into getFieldErrors and submitError', async () => {
    let formCtx!: ReturnType<typeof useFormSchema<{ sku: string }>>

    const Host = defineComponent({
      setup() {
        formCtx = useFormSchema({
          defaultValues: { sku: 'DUP-1' },
          onSubmit: async () => {
            throw new ApiError(422, {
              code: 'VALIDATION_FAILED',
              message: 'Validation failed',
              errors: { sku: ['SKU 已存在'] },
            })
          },
        })
        return () => null
      },
    })

    const wrapper = mount(Host)
    await formCtx.handleSubmit()

    expect(formCtx.serverErrors.value).toEqual({ sku: ['SKU 已存在'] })
    expect(formCtx.getFieldErrors('sku', [])).toEqual([{ message: 'SKU 已存在' }])

    formCtx.clearFieldError('sku')
    expect(formCtx.getFieldErrors('sku', [])).toEqual([])
    wrapper.unmount()
  })

  it('provides setFieldValue in CustomFieldRenderContext and syncs reactive defaultValues when untouched', async () => {
    const submitted: FormValues[] = []
    const defaultValues = shallowRef({ target: 'init', trigger: '' })

    const schema: FormSchemaInput<FormValues>[] = [
      TextInput.make('target').label('目标字段'),
      CustomField.make('trigger')
        .label('联动触发器')
        .render(({ setFieldValue }) =>
          h(
            'button',
            {
              type: 'button',
              'data-test': 'fill-target',
              onClick: () => setFieldValue('target', 'from-custom'),
            },
            '回填',
          ),
        ),
    ]

    const Host = defineComponent({
      setup() {
        return () =>
          h(SchemaForm, {
            schema,
            defaultValues: defaultValues.value,
            onSubmit: (vals: FormValues) => {
              submitted.push(vals)
            },
          })
      },
    })

    const wrapper = mount(Host, { global: { plugins: [i18n] } })
    await flushPromises()

    // 未脏状态下外部 defaultValues 异步就绪应自动同步
    defaultValues.value = { target: 'async-loaded', trigger: '' }
    await flushPromises()
    expect((wrapper.find('input[id$="target"]').element as HTMLInputElement).value).toBe('async-loaded')

    // CustomField 直接调用 setFieldValue 回填其他字段
    await wrapper.get('[data-test="fill-target"]').trigger('click')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(submitted).toHaveLength(1)
    expect(submitted[0]?.target).toBe('from-custom')
    wrapper.unmount()
  })

  it('supports Section.headerActions and mixed Infolist TextEntry inside SchemaForm', async () => {
    const submitted: FormValues[] = []
    let capturedActionName = ''
    const fillPresetAction = Action.make<FormValues>('preset')
      .label('填充示例')
      .handler((vals) => {
        capturedActionName = String(vals.name ?? '')
      })

    const schema: FormSchemaInput<FormValues>[] = [
      Section.make('混合表单')
        .headerActions([fillPresetAction])
        .columns(2)
        .schema([TextInput.make('name').label('名称'), TextEntry.make('previewCode').label('只读编号').mono()]),
    ]

    const wrapper = mount(SchemaForm, {
      props: {
        schema,
        defaultValues: { name: 'Alpha', previewCode: 'ORD-99' },
        onSubmit: (vals: FormValues) => {
          submitted.push(vals)
        },
      },
      global: { plugins: [i18n] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('只读编号')
    expect(wrapper.text()).toContain('ORD-99')

    const headerBtn = wrapper.findAll('button').find((b) => b.text().includes('填充示例'))
    expect(headerBtn).toBeTruthy()
    await headerBtn!.trigger('click')
    await flushPromises()
    expect(capturedActionName).toBe('Alpha')

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(submitted).toHaveLength(1)
    expect(submitted[0]).toEqual({ name: 'Alpha', previewCode: 'ORD-99' })
    wrapper.unmount()
  })

  it('shows UnsavedChangesBar on dirty page-level SchemaForm and supports discard and save', async () => {
    const submitted: FormValues[] = []
    const schema: FormSchemaInput<FormValues>[] = [TextInput.make('title').label('标题')]

    const wrapper = mount(SchemaForm, {
      attachTo: document.body,
      props: {
        schema,
        defaultValues: { title: 'Initial' },
        floatingUnsavedBar: true,
        onSubmit: async (vals: FormValues) => {
          submitted.push(vals)
        },
      },
      global: { plugins: [i18n] },
    })
    await flushPromises()

    expect(queryUnsavedBar()).toBeNull()

    const input = wrapper.find('input')
    await input.setValue('Updated Title')
    await input.trigger('blur')
    await flushPromises()

    const bar = queryUnsavedBar()
    expect(bar).not.toBeNull()
    expect(bar?.textContent).toContain(i18n.global.t('form.unsavedBarMessage'))

    const discardBtn = Array.from(bar?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes(i18n.global.t('form.discardDraft')),
    )
    expect(discardBtn).toBeTruthy()
    discardBtn!.click()
    await flushPromises()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('Initial')
    expect(queryUnsavedBar()).toBeNull()

    await input.setValue('Final Title')
    await flushPromises()
    const saveBtn = Array.from(queryUnsavedBar()?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes(i18n.global.t('actions.save')),
    )
    saveBtn!.click()
    await flushPromises()
    expect(submitted).toEqual([{ title: 'Final Title' }])
    wrapper.unmount()
    expect(queryUnsavedBar()).toBeNull()
  })

  it('resets back to latest synced baseline instead of stale mount defaults, aligns UTC ISO dates in DatePickerField, and avoids double Switch labels', async () => {
    const defaultValues = shallowRef<FormValues>({ title: 'MountDefault' })
    let formApi!: ReturnType<typeof useFormSchema>

    const nodes = [TextInput.make('title').label('Title')]
    const ResetHost = defineComponent({
      components: { SchemaForm },
      setup() {
        formApi = useFormSchema({
          nodes,
          defaultValues,
          onSubmit: () => {},
        })
        return { formApi, nodes }
      },
      template: '<SchemaForm :context="formApi" :schema="nodes" />',
    })

    const resetWrapper = mount(ResetHost, { global: { plugins: [i18n] } })
    await flushPromises()
    defaultValues.value = { title: 'SavedBaseline' }
    await flushPromises()
    formApi.setFieldValue('title', 'EditedDraft')
    await flushPromises()
    formApi.reset()
    await flushPromises()
    expect(formApi.values.value.title).toBe('SavedBaseline')
    resetWrapper.unmount()

    const utcIso = '2026-06-01T12:30:00Z'
    const parsedUtc = parseSafeDate(utcIso)!
    const pickerWrapper = mount(SchemaForm, {
      props: {
        schema: [
          DatePickerField.make('dueAt').label('截止时间').mode('datetime'),
          ToggleField.make('enabled').label('启用'),
        ],
        defaultValues: { dueAt: utcIso, enabled: false },
      },
      global: { plugins: [i18n] },
    })
    await flushPromises()
    const triggerText = pickerWrapper.find('[id$="-dueAt"]').text()
    expect(triggerText).toContain(format(parsedUtc, 'yyyy-MM-dd'))
    expect(triggerText).toContain(format(parsedUtc, 'HH:mm'))
    expect(pickerWrapper.findAll('label').length).toBe(2)
    pickerWrapper.unmount()
  })

  it('generates unique useId-based field ids across concurrent forms and cancels debounced onValueChange on unmount', async () => {
    vi.useFakeTimers()
    try {
      const onChangeSpy = vi.fn<(val: unknown) => void>()
      const showFirstForm = shallowRef(true)
      const DualHost = defineComponent({
        setup() {
          const schemaA: FormSchemaInput<FormValues>[] = [
            TextInput.make('title')
              .label('Title A')
              .debounce(200)
              .onValueChange(({ value }) => onChangeSpy(value)),
          ]
          const schemaB: FormSchemaInput<FormValues>[] = [TextInput.make('title').label('Title B')]
          return () =>
            h('div', [
              showFirstForm.value ? h(SchemaForm, { key: 'a', schema: schemaA, defaultValues: { title: 'A' } }) : null,
              h(SchemaForm, { key: 'b', schema: schemaB, defaultValues: { title: 'B' } }),
            ])
        },
      })

      const wrapper = mount(DualHost, { global: { plugins: [i18n] } })
      await flushPromises()

      const inputs = wrapper.findAll('input[id$="-title"]')
      const labels = wrapper.findAll('label')
      expect(inputs).toHaveLength(2)
      const idA = inputs[0]!.attributes('id')
      const idB = inputs[1]!.attributes('id')
      expect(idA).toBeTruthy()
      expect(idB).toBeTruthy()
      expect(idA).not.toBe(idB)
      expect(labels[0]!.attributes('for')).toBe(idA)
      expect(labels[1]!.attributes('for')).toBe(idB)

      await inputs[0]!.setValue('pending')
      showFirstForm.value = false
      await flushPromises()
      vi.advanceTimersByTime(300)
      expect(onChangeSpy).not.toHaveBeenCalled()

      wrapper.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('clears container descendants on clearOnHide and dehydrates nested Repeater/Builder subfields', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const schema: FormSchemaInput<FormValues>[] = [
      ToggleField.make('showAdvanced').label('Show Advanced'),
      Section.make('Advanced')
        .hidden((vals) => !vals.showAdvanced)
        .clearOnHide()
        .schema([
          Grid.make(2).schema([TextInput.make('secret').label('Secret'), TextInput.make('token').label('Token')]),
        ]),
      RepeaterField.make('items')
        .label('Items')
        .defaultItem(() => ({ name: '', tempNote: '' }))
        .schema([TextInput.make('name').label('Name'), TextInput.make('tempNote').label('Temp').dehydrated(false)]),
      BuilderField.make('sections')
        .label('Sections')
        .blocks([
          BuilderBlock.make('hero')
            .label('Hero')
            .schema([
              TextInput.make('heading').label('Heading'),
              TextInput.make('draftOnly').label('Draft').dehydrated(false),
            ]),
        ]),
    ]

    const wrapper = mount(SchemaForm, {
      props: {
        schema,
        defaultValues: {
          showAdvanced: true,
          secret: 's3cr3t',
          token: 'tok',
          items: [{ name: 'Row1', tempNote: 'drop-me' }],
          sections: [{ type: 'hero', data: { heading: 'Main', draftOnly: 'drop-block-temp' } }],
        },
        onSubmit,
      },
      global: { plugins: [i18n] },
    })
    await flushPromises()

    // Toggle showAdvanced off -> Section hides and clears secret & token
    const switchBtn = wrapper.find('button[role="switch"]')
    await switchBtn.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    const payload = onSubmit.mock.calls[0]?.[0]
    expect(payload?.secret).toBeUndefined()
    expect(payload?.token).toBeUndefined()
    expect(payload?.items).toEqual([{ name: 'Row1' }])
    expect(payload?.sections).toEqual([{ type: 'hero', data: { heading: 'Main' } }])
    wrapper.unmount()
  })

  it('blocks Wizard step advance on nested Repeater field validation errors and renders semantic group labels', async () => {
    const validationSchema = z.object({
      items: z.array(z.object({ title: z.string().trim().min(1, '子项标题必填') })),
    })

    const wrapper = mount(SchemaForm, {
      props: {
        schema: [
          Wizard.make().steps([
            WizardStep.make('s1')
              .label('Step 1')
              .schema([
                RepeaterField.make('items')
                  .label('Items')
                  .defaultItem(() => ({ title: '' }))
                  .schema([TextInput.make('title').label('Item Title')]),
                SelectField.make('emptySelect').label('Empty Select').nullableLabel('None').options([]),
                CheckboxListField.make('checks')
                  .label('Checks')
                  .options([{ label: 'A', value: 'a' }]),
                RadioField.make('radios')
                  .label('Radios')
                  .options([{ label: 'R1', value: 'r1', description: 'desc' }]),
                ToggleButtonsField.make('toggles')
                  .label('Toggles')
                  .options([{ label: 'T1', value: 't1' }]),
              ]),
            WizardStep.make('s2')
              .label('Step 2')
              .schema([TextInput.make('done').label('Done Field')]),
          ]),
        ],
        defaultValues: {
          items: [{ title: '' }],
          emptySelect: null,
          checks: [],
          radios: 'r1',
          toggles: 't1',
          done: '',
        },
        validationSchema,
      },
      global: { plugins: [i18n] },
    })

    await flushPromises()

    // Non-labelable multi-control groups must not have <label for="..."> pointing to a <div>
    const itemsGroup = wrapper.find('[role="group"][aria-labelledby$="-items-label"]')
    expect(itemsGroup.exists()).toBe(true)
    expect(wrapper.find(`label[for="${itemsGroup.attributes('id')}"]`).exists()).toBe(false)

    // Radio options must not nest <div> inside <label>
    const radioLabels = wrapper.findAll('[role="radiogroup"] label')
    expect(radioLabels).toHaveLength(1)
    expect(radioLabels[0]!.findAll('div')).toHaveLength(0)

    // Attempt to advance Wizard step while nested items[0].title is invalid -> blocked on Step 1
    const nextButton = wrapper.findAll('button').find((btn) => btn.text().includes(i18n.global.t('form.nextStep')))
    await nextButton!.trigger('click')
    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('子项标题必填')
    expect(wrapper.text()).not.toContain('Done Field')
    wrapper.unmount()
  })
})
