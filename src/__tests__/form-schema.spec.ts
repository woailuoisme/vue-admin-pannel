import { defineComponent, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import {
  checkboxField,
  combobox,
  datePicker,
  formGrid,
  formSection,
  formTabs,
  formWizard,
  numberInput,
  repeater,
  SchemaForm,
  selectField,
  tagsInput,
  textarea,
  textInput,
  toggle,
  useFormSchema,
  type FormSchemaNode,
  type FormValues,
} from '@/components/form'
import { i18n } from '@/locales'
import { ApiError } from '@/lib/api-error'

describe('SchemaForm & Filament 5 Form DSL', () => {
  afterEach(() => {
    i18n.global.locale.value = 'zh-CN'
    document.body.innerHTML = ''
  })

  it('renders fields inside section/grid/tabs, reacts to hidden/disabled, and submits values', async () => {
    const submitted: FormValues[] = []
    const schema: FormSchemaNode<FormValues>[] = [
      formSection({
        heading: '基础资料',
        description: '配置名称与开关',
        columns: 2,
        children: [
          textInput({
            name: 'code',
            label: '编码',
            uppercase: true,
            prefix: 'SKU-',
            required: true,
          }),
          numberInput({
            name: 'count',
            label: '数量',
            min: 1,
            max: 100,
          }),
          toggle({
            name: 'hasNote',
            label: '填写备注',
            columnSpan: 'full',
          }),
          textarea({
            name: 'note',
            label: '备注说明',
            hidden: (vals) => !vals.hasNote,
            columnSpan: 'full',
          }),
        ],
      }),
      formGrid({
        columns: 2,
        children: [
          selectField({
            name: 'role',
            label: '角色',
            options: [
              { label: '管理员', value: 'admin' },
              { label: '观察员', value: 'viewer' },
            ],
          }),
          combobox({
            name: 'region',
            label: '区域',
            options: [{ label: '华东', value: 'east' }],
          }),
          checkboxField({
            name: 'agree',
            label: '同意协议',
          }),
          datePicker({
            name: 'launchDate',
            label: '上线日期',
          }),
          tagsInput({
            name: 'tags',
            label: '标签',
          }),
        ],
      }),
      formTabs({
        tabs: [
          {
            key: 'extra',
            label: '扩展属性',
            children: [
              textInput({
                name: 'alias',
                label: '别名',
                disabled: (vals) => vals.role === 'viewer',
              }),
            ],
          },
        ],
      }),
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

    const schema: FormSchemaNode<FormValues>[] = [
      formWizard({
        submitLabel: '完成提交',
        steps: [
          {
            key: 'step1',
            label: '第一步',
            validateFields: ['title'],
            children: [
              textInput({
                name: 'title',
                label: '方案标题',
                required: true,
              }),
            ],
          },
          {
            key: 'step2',
            label: '第二步',
            children: [
              repeater({
                name: 'items',
                label: '明细列表',
                addLabel: '新增明细',
                minItems: 1,
                maxItems: 3,
                defaultItem: () => ({ name: '' }),
                fields: [
                  textInput({
                    name: 'name',
                    label: '条目名称',
                  }),
                ],
              }),
            ],
          },
        ],
      }),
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
    const nextButton = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes(i18n.global.t('form.nextStep')))
    expect(nextButton).toBeTruthy()
    await nextButton!.trigger('click')
    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('标题至少 2 个字符')
    expect(wrapper.text()).not.toContain('明细列表')

    // Fill title and advance to step 2
    await wrapper.find('input').setValue('春季促销方案')
    await nextButton!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('明细列表')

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

    formCtx.clearServerError('sku')
    expect(formCtx.getFieldErrors('sku', [])).toEqual([])
    wrapper.unmount()
  })
})
