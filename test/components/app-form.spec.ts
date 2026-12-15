import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { defineAction } from '@/components/action'
import { SectionCard } from '@/components/display'
import {
  AppForm,
  CheckboxListControl,
  ComboboxControl,
  DatePickerControl,
  FormBlocks,
  FormField,
  FormRepeater,
  FormWizard,
  NumberControl,
  RadioGroupControl,
  SelectControl,
  TagsControl,
  TextareaAutosize,
  TextControl,
  ToggleButtonsControl,
  useAppForm,
  vMaskito,
  type FormBlockDef,
  type FormValues,
  type FormWizardStep,
} from '@/components/form'
import { DetailItem, DetailList } from '@/components/infolist'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { maskitoTransform } from '@maskito/core'
import { resolveTextMask } from '@/components/form/masks'
import { createDefaultFormShowcaseValues, formShowcaseValidationSchema } from '@/features/showcase/form/schemas'
import { ApiError } from '@/lib/api-error'
import { setAppLocale } from '@/locales'
import { m } from '@/paraglide/messages'

function queryUnsavedBar(): HTMLElement | null {
  return document.body.querySelector('[data-slot="unsaved-changes-bar"]') as HTMLElement | null
}

describe('AppForm & Scheme 2 Form Composition API', () => {
  afterEach(() => {
    setAppLocale('zh-CN')
    document.body.innerHTML = ''
  })

  it('renders fields inside SectionCard/Tabs, reacts to hidden/disabled, and submits transformed values', async () => {
    interface DemoValues extends FormValues {
      code: string
      count: number
      hasNote: boolean
      note: string
      role: string
      region: string
      launchDate: string
      tags: string[]
      alias: string
    }

    const demoSchema = z.object({
      code: z.string().trim().min(1),
    })

    const submitted: DemoValues[] = []
    const Host = defineComponent({
      components: {
        AppForm,
        ComboboxControl,
        DatePickerControl,
        FormField,
        NumberControl,
        SectionCard,
        SelectControl,
        Switch,
        Tabs,
        TabsContent,
        TabsList,
        TabsTrigger,
        TagsControl,
        TextareaAutosize,
        TextControl,
      },
      setup() {
        const ctx = useAppForm<DemoValues>({
          defaultValues: {
            code: 'ab-1',
            count: 5,
            hasNote: false,
            note: '',
            role: 'viewer',
            region: 'east',
            launchDate: '2026-05-01',
            tags: ['hot'],
            alias: 'demo',
          },
          schema: demoSchema,
          onSubmit: (values) => {
            submitted.push(values)
          },
        })
        return { ctx }
      },
      template: `
        <AppForm :context="ctx">
          <SectionCard title="基础资料" description="配置名称与开关" :columns="2">
            <FormField name="code" label="编码">
              <template #default="{ controlBind }">
                <TextControl v-bind="controlBind" uppercase prefix="SKU-" data-test="code-input" />
              </template>
            </FormField>
            <FormField name="count" label="数量">
              <template #default="{ controlBind }">
                <NumberControl v-bind="controlBind" :min="1" :max="100" />
              </template>
            </FormField>
            <FormField name="hasNote" label="填写备注" span="full">
              <template #default="{ id, value, setValue }">
                <Switch :id="id" :model-value="Boolean(value)" @update:model-value="setValue" />
              </template>
            </FormField>
            <FormField v-if="ctx.values.value.hasNote" name="note" label="备注说明" span="full">
              <template #default="{ controlBind }">
                <TextareaAutosize v-bind="controlBind" />
              </template>
            </FormField>
          </SectionCard>

          <SectionCard :columns="2">
            <FormField name="role" label="角色">
              <template #default="{ controlBind }">
                <SelectControl
                  v-bind="controlBind"
                  :options="[
                    { label: '管理员', value: 'admin' },
                    { label: '观察员', value: 'viewer' },
                  ]"
                />
              </template>
            </FormField>
            <FormField name="region" label="区域">
              <template #default="{ controlBind }">
                <ComboboxControl v-bind="controlBind" :options="[{ label: '华东', value: 'east' }]" />
              </template>
            </FormField>
            <FormField name="launchDate" label="上线日期">
              <template #default="{ controlBind }">
                <DatePickerControl v-bind="controlBind" />
              </template>
            </FormField>
            <FormField name="tags" label="标签" omit-label-for>
              <template #default="{ controlBind }">
                <TagsControl v-bind="controlBind" />
              </template>
            </FormField>
          </SectionCard>

          <Tabs default-value="extra">
            <TabsList>
              <TabsTrigger value="extra">扩展属性</TabsTrigger>
            </TabsList>
            <TabsContent value="extra">
              <FormField name="alias" label="别名" :disabled="ctx.values.value.role === 'viewer'">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" data-test="alias-input" />
                </template>
              </FormField>
            </TabsContent>
          </Tabs>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

    expect(wrapper.text()).toContain('基础资料')
    expect(wrapper.text()).toContain('SKU-')
    expect(wrapper.text()).not.toContain('备注说明')

    const aliasInput = wrapper.get('[data-test="alias-input"]').element as HTMLInputElement
    expect(aliasInput.disabled).toBe(true)

    await wrapper.get('[data-test="code-input"]').setValue('key-09')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(submitted).toHaveLength(1)
    expect(submitted[0]?.code).toBe('KEY-09')
    wrapper.unmount()
  })

  it('supports FormRepeater item add/remove and FormWizard per-step validation blocking', async () => {
    const onSubmit = vi.fn<(values: FormValues) => void>()
    const stepChangeSpy = vi.fn<(key: string, idx: number) => void>()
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

    const steps: FormWizardStep[] = [
      { key: 'step1', label: '第一步', validateFields: ['title'] },
      { key: 'step2', label: '第二步' },
    ]

    const Host = defineComponent({
      components: { AppForm, FormField, FormRepeater, FormWizard, TextControl },
      setup() {
        const ctx = useAppForm({
          defaultValues: {
            title: '',
            items: [{ name: '第一项' }],
          },
          schema: validationSchema,
          onSubmit,
        })
        return { ctx, steps, stepChangeSpy }
      },
      template: `
        <AppForm :context="ctx" hide-submit-footer>
          <FormWizard :steps="steps" submit-label="完成提交" @step-change="stepChangeSpy">
            <template #step-step1>
              <FormField name="title" label="方案标题">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </template>
            <template #step-step2>
              <FormRepeater
                name="items"
                label="明细列表"
                add-label="新增明细"
                :min-items="1"
                :max-items="3"
                :default-item="() => ({ name: '' })"
              >
                <template #item="{ fieldName }">
                  <FormField :name="fieldName('name')" label="条目名称">
                    <template #default="{ controlBind }">
                      <TextControl v-bind="controlBind" />
                    </template>
                  </FormField>
                </template>
              </FormRepeater>
            </template>
          </FormWizard>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

    expect(wrapper.text()).toContain('Step 1 of 2')

    const nextButton = wrapper.findAll('button').find((btn) => btn.text().includes(m.form_next_step()))
    expect(nextButton).toBeTruthy()
    await nextButton!.trigger('click')
    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('标题至少 2 个字符')
    expect(wrapper.text()).not.toContain('明细列表')
    expect(stepChangeSpy).not.toHaveBeenCalled()

    await wrapper.find('input').setValue('春季促销方案')
    await nextButton!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Step 2 of 2')
    expect(wrapper.text()).toContain('明细列表')
    expect(stepChangeSpy).toHaveBeenCalledWith('step2', 1)

    const addBtn = wrapper.findAll('button').find((btn) => btn.text().includes('新增明细'))
    expect(addBtn).toBeTruthy()
    await addBtn!.trigger('click')
    await flushPromises()

    const lineInputs = wrapper.findAll('input')
    expect(lineInputs).toHaveLength(2)
    await lineInputs[1]!.setValue('第二项')

    const finishBtn = wrapper.findAll('button').find((btn) => btn.text().includes('完成提交'))
    expect(finishBtn).toBeTruthy()
    await finishBtn!.trigger('click')
    await flushPromises()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      title: '春季促销方案',
      items: [{ name: '第一项' }, { name: '第二项' }],
    })
    wrapper.unmount()
  })

  it('maps 422 ApiError serverErrors into FormField errors and clears them on edit', async () => {
    let formCtx!: ReturnType<typeof useAppForm<{ sku: string }>>

    const Host = defineComponent({
      components: { AppForm, FormField, TextControl },
      setup() {
        formCtx = useAppForm({
          defaultValues: { sku: 'DUP-1' },
          onSubmit: async () => {
            throw new ApiError(422, {
              code: 'VALIDATION_FAILED',
              message: 'Validation failed',
              errors: { sku: ['SKU 已存在'] },
            })
          },
        })
        return { formCtx }
      },
      template: `
        <AppForm :context="formCtx">
          <FormField name="sku" label="SKU">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" />
            </template>
          </FormField>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()
    await formCtx.handleSubmit()
    await flushPromises()

    expect(formCtx.serverErrors.value).toEqual({ sku: ['SKU 已存在'] })
    expect(wrapper.text()).toContain('SKU 已存在')

    await wrapper.find('input').setValue('DUP-2')
    await flushPromises()

    expect(formCtx.serverErrors.value).toEqual({})
    expect(wrapper.text()).not.toContain('SKU 已存在')
    wrapper.unmount()
  })

  it('provides setFieldValue in slot scope and syncs reactive defaultValues when untouched', async () => {
    const submitted: FormValues[] = []
    const defaultValues = shallowRef({ target: 'init', trigger: '' })

    const Host = defineComponent({
      components: { AppForm, Button, FormField, TextControl },
      setup() {
        const ctx = useAppForm({
          defaultValues,
          onSubmit: (vals) => {
            submitted.push(vals)
          },
        })
        return { ctx }
      },
      template: `
        <AppForm :context="ctx">
          <FormField name="target" label="目标字段">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" data-test="target-input" />
            </template>
          </FormField>
          <FormField name="trigger" label="联动触发器" omit-label-for>
            <template #default>
              <Button type="button" data-test="fill-target" @click="ctx.setFieldValue('target', 'from-custom')">
                回填
              </Button>
            </template>
          </FormField>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

    defaultValues.value = { target: 'async-loaded', trigger: '' }
    await flushPromises()
    expect((wrapper.get('[data-test="target-input"]').element as HTMLInputElement).value).toBe('async-loaded')

    await wrapper.get('[data-test="fill-target"]').trigger('click')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(submitted).toHaveLength(1)
    expect(submitted[0]?.target).toBe('from-custom')
    wrapper.unmount()
  })

  it('supports SectionCard headerActions and mixed DetailList items inside AppForm', async () => {
    const submitted: FormValues[] = []
    let capturedActionName = ''
    const fillPresetAction = defineAction<FormValues>({
      key: 'preset',
      label: '填充示例',
      handler: (vals) => {
        capturedActionName = String(vals.name ?? '')
      },
    })

    const Host = defineComponent({
      components: { AppForm, DetailItem, DetailList, FormField, SectionCard, TextControl },
      setup() {
        const ctx = useAppForm({
          defaultValues: { name: 'Alpha', previewCode: 'ORD-99' },
          onSubmit: (vals) => {
            submitted.push(vals)
          },
        })
        return { ctx, fillPresetAction }
      },
      template: `
        <AppForm :context="ctx">
          <SectionCard
            title="混合表单"
            :columns="2"
            :header-actions="[fillPresetAction]"
            :action-context="ctx.values.value"
          >
            <FormField name="name" label="名称">
              <template #default="{ controlBind }">
                <TextControl v-bind="controlBind" />
              </template>
            </FormField>
            <DetailList :record="ctx.values.value" :columns="1">
              <DetailItem label="只读编号" :value="ctx.values.value.previewCode" mono />
            </DetailList>
          </SectionCard>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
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

  it('shows UnsavedChangesBar on dirty AppForm and supports discard and save', async () => {
    const submitted: FormValues[] = []

    const Host = defineComponent({
      components: { AppForm, FormField, TextControl },
      setup() {
        const ctx = useAppForm({
          defaultValues: { title: 'Initial' },
          onSubmit: async (vals) => {
            submitted.push(vals)
          },
        })
        return { ctx }
      },
      template: `
        <AppForm :context="ctx" floating-unsaved-bar>
          <FormField name="title" label="标题">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" />
            </template>
          </FormField>
        </AppForm>
      `,
    })

    const wrapper = mount(Host, { attachTo: document.body })
    await flushPromises()

    expect(queryUnsavedBar()).toBeNull()

    const input = wrapper.find('input')
    await input.setValue('Updated Title')
    await input.trigger('blur')
    await flushPromises()

    const bar = queryUnsavedBar()
    expect(bar).not.toBeNull()
    expect(bar?.textContent).toContain(m.form_unsaved_bar_message())

    const discardBtn = Array.from(bar?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes(m.form_discard_draft()),
    )
    expect(discardBtn).toBeTruthy()
    discardBtn!.click()
    await flushPromises()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('Initial')
    expect(queryUnsavedBar()).toBeNull()

    await input.setValue('Final Title')
    await flushPromises()
    const saveBtn = Array.from(queryUnsavedBar()?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes(m.actions_save()),
    )
    saveBtn!.click()
    await flushPromises()
    expect(submitted).toEqual([{ title: 'Final Title' }])
    wrapper.unmount()
    expect(queryUnsavedBar()).toBeNull()
  })

  it('resets to latest synced baseline, formats datetime in DatePickerControl, and avoids double Switch labels', async () => {
    const defaultValues = shallowRef<FormValues>({ title: 'MountDefault' })
    let formApi!: ReturnType<typeof useAppForm>

    const ResetHost = defineComponent({
      components: { AppForm, FormField, TextControl },
      setup() {
        formApi = useAppForm({
          defaultValues,
          onSubmit: () => {},
        })
        return { formApi }
      },
      template: `
        <AppForm :context="formApi">
          <FormField name="title" label="Title">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" />
            </template>
          </FormField>
        </AppForm>
      `,
    })

    const resetWrapper = mount(ResetHost)
    await flushPromises()
    defaultValues.value = { title: 'SavedBaseline' }
    await flushPromises()
    formApi.setFieldValue('title', 'EditedDraft')
    await flushPromises()
    formApi.reset()
    await flushPromises()
    expect(formApi.values.value.title).toBe('SavedBaseline')
    resetWrapper.unmount()

    const pickerWrapper = mount(
      defineComponent({
        components: { AppForm, DatePickerControl, FormField, Switch },
        setup() {
          const ctx = useAppForm({
            defaultValues: { dueAt: '2026-06-01T12:30:00Z', enabled: false },
            onSubmit: () => {},
          })
          return { ctx }
        },
        template: `
          <AppForm :context="ctx">
            <FormField name="dueAt" label="截止时间">
              <template #default="{ controlBind }">
                <DatePickerControl v-bind="controlBind" mode="datetime" data-test="due-picker" />
              </template>
            </FormField>
            <FormField name="enabled" label="启用">
              <template #default="{ id, value, setValue }">
                <Switch :id="id" :model-value="Boolean(value)" @update:model-value="setValue" />
              </template>
            </FormField>
          </AppForm>
        `,
      }),
    )
    await flushPromises()
    const triggerText = pickerWrapper.get('[data-test="due-picker"]').text()
    expect(triggerText).toContain('2026-06-01')
    expect(triggerText).toContain('12:30')
    expect(pickerWrapper.findAll('label').length).toBe(2)
    pickerWrapper.unmount()
  })

  it('generates unique useId-based field ids across concurrent forms and debounces @change', async () => {
    vi.useFakeTimers()
    try {
      const onChangeSpy = vi.fn<(val: unknown) => void>()
      const showFirstForm = shallowRef(true)

      const SingleForm = defineComponent({
        components: { AppForm, FormField, TextControl },
        props: {
          title: { type: String, required: true },
          debounceMs: { type: Number, default: 0 },
          onTitleChange: { type: Function, default: undefined },
        },
        setup(props) {
          const ctx = useAppForm({
            defaultValues: { title: props.title },
            onSubmit: () => {},
          })
          return { ctx }
        },
        template: `
          <AppForm :context="ctx" hide-submit-footer>
            <FormField
              name="title"
              :label="'Title ' + title"
              :debounce-ms="debounceMs"
              @change="(v) => onTitleChange?.(v)"
            >
              <template #default="{ controlBind }">
                <TextControl v-bind="controlBind" data-test="title-input" />
              </template>
            </FormField>
          </AppForm>
        `,
      })

      const DualHost = defineComponent({
        setup() {
          return () =>
            h('div', [
              showFirstForm.value
                ? h(SingleForm, { key: 'a', title: 'A', debounceMs: 200, onTitleChange: onChangeSpy })
                : null,
              h(SingleForm, { key: 'b', title: 'B' }),
            ])
        },
      })

      const wrapper = mount(DualHost)
      await flushPromises()

      const inputs = wrapper.findAll('[data-test="title-input"]')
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

  it('clears conditionally unmounted fields with clearOnHide and strips draft fields via transformValues', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()

    interface ClearDemoValues extends FormValues {
      showAdvanced: boolean
      secret?: string
      token?: string
      items: Array<{ name: string; tempNote?: string }>
      sections: Array<{ type: string; data: { heading: string; draftOnly?: string } }>
    }

    const blocks: FormBlockDef[] = [
      { type: 'hero', label: 'Hero', defaultData: () => ({ heading: '', draftOnly: '' }) },
    ]

    const Host = defineComponent({
      components: { AppForm, FormBlocks, FormField, FormRepeater, SectionCard, Switch, TextControl },
      setup() {
        const ctx = useAppForm<ClearDemoValues>({
          defaultValues: {
            showAdvanced: true,
            secret: 's3cr3t',
            token: 'tok',
            items: [{ name: 'Row1', tempNote: 'drop-me' }],
            sections: [{ type: 'hero', data: { heading: 'Main', draftOnly: 'drop-block-temp' } }],
          },
          transformValues: (vals) => ({
            ...vals,
            items: vals.items.map((row) => ({ name: row.name })),
            sections: vals.sections.map((b) => ({
              type: b.type,
              data: { heading: b.data.heading },
            })),
          }),
          onSubmit,
        })
        return { ctx, blocks }
      },
      template: `
        <AppForm :context="ctx">
          <FormField name="showAdvanced" label="Show Advanced">
            <template #default="{ id, value, setValue }">
              <Switch :id="id" :model-value="Boolean(value)" @update:model-value="setValue" />
            </template>
          </FormField>

          <SectionCard v-if="ctx.values.value.showAdvanced" title="Advanced" :columns="2">
            <FormField name="secret" label="Secret" clear-on-hide>
              <template #default="{ controlBind }">
                <TextControl v-bind="controlBind" />
              </template>
            </FormField>
            <FormField name="token" label="Token" clear-on-hide>
              <template #default="{ controlBind }">
                <TextControl v-bind="controlBind" />
              </template>
            </FormField>
          </SectionCard>

          <FormRepeater name="items" label="Items" :default-item="() => ({ name: '', tempNote: '' })">
            <template #item="{ fieldName }">
              <FormField :name="fieldName('name')" label="Name">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
              <FormField :name="fieldName('tempNote')" label="Temp">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </template>
          </FormRepeater>

          <FormBlocks name="sections" label="Sections" :blocks="blocks">
            <template #block-hero="{ fieldName }">
              <FormField :name="fieldName('heading')" label="Heading">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
              <FormField :name="fieldName('draftOnly')" label="Draft">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </template>
          </FormBlocks>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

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

  it('blocks FormWizard step advance on nested FormRepeater validation errors and renders accessible group labels', async () => {
    const validationSchema = z.object({
      items: z.array(z.object({ title: z.string().trim().min(1, '子项标题必填') })),
    })
    const steps: FormWizardStep[] = [
      { key: 's1', label: 'Step 1', validateFields: ['items'] },
      { key: 's2', label: 'Step 2' },
      { key: 's3', label: 'Disabled Step', disabled: true },
    ]

    const Host = defineComponent({
      components: {
        AppForm,
        CheckboxListControl,
        FormField,
        FormRepeater,
        FormWizard,
        RadioGroupControl,
        SelectControl,
        TextControl,
        ToggleButtonsControl,
      },
      setup() {
        const ctx = useAppForm({
          defaultValues: {
            items: [{ title: '' }],
            emptySelect: null,
            checks: [],
            radios: 'r1',
            toggles: 't1',
            done: '',
          },
          schema: validationSchema,
          onSubmit: () => {},
        })
        return { ctx, steps }
      },
      template: `
        <AppForm :context="ctx" hide-submit-footer>
          <FormWizard :steps="steps">
            <template #step-s1>
              <FormRepeater name="items" label="Items" :default-item="() => ({ title: '' })">
                <template #item="{ fieldName }">
                  <FormField :name="fieldName('title')" label="Item Title">
                    <template #default="{ controlBind }">
                      <TextControl v-bind="controlBind" />
                    </template>
                  </FormField>
                </template>
              </FormRepeater>
              <FormField name="emptySelect" label="Empty Select">
                <template #default="{ controlBind }">
                  <SelectControl v-bind="controlBind" nullable-label="None" :options="[]" />
                </template>
              </FormField>
              <FormField name="checks" label="Checks" omit-label-for>
                <template #default="{ id, labelId, value, setValue }">
                  <CheckboxListControl
                    :id="id"
                    :label-id="labelId"
                    :model-value="value"
                    :options="[{ label: 'A', value: 'a' }]"
                    @update:model-value="setValue"
                  />
                </template>
              </FormField>
              <FormField name="radios" label="Radios" omit-label-for>
                <template #default="{ id, labelId, value, setValue }">
                  <RadioGroupControl
                    :id="id"
                    :label-id="labelId"
                    :model-value="value"
                    :options="[{ label: 'R1', value: 'r1', description: 'desc' }]"
                    @update:model-value="setValue"
                  />
                </template>
              </FormField>
              <FormField name="toggles" label="Toggles" omit-label-for>
                <template #default="{ controlBind, labelId }">
                  <ToggleButtonsControl
                    v-bind="controlBind"
                    :label-id="labelId"
                    :options="[{ label: 'T1', value: 't1' }]"
                  />
                </template>
              </FormField>
            </template>
            <template #step-s2>
              <FormField name="done" label="Done Field">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </template>
          </FormWizard>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

    const checksGroup = wrapper.find('[role="group"][aria-labelledby$="-label"]')
    expect(checksGroup.exists()).toBe(true)
    expect(wrapper.find(`label[for="${checksGroup.attributes('id')}"]`).exists()).toBe(false)

    const radioLabels = wrapper.findAll('[role="radiogroup"] label')
    expect(radioLabels).toHaveLength(1)
    expect(radioLabels[0]!.findAll('div')).toHaveLength(0)

    const nextButton = wrapper.findAll('button').find((btn) => btn.text().includes(m.form_next_step()))
    await nextButton!.trigger('click')
    await flushPromises()
    await nextTick()

    expect(wrapper.text()).toContain('子项标题必填')
    expect(wrapper.text()).not.toContain('Done Field')
    wrapper.unmount()
  })

  it('enforces Maskito presets and custom masks cleanly on TextControl and vMaskito', async () => {
    const customCodeMask = {
      mask: [/[A-Z]/, /[A-Z]/, '-', /\d/, /\d/, /\d/],
      preprocessors: [
        ({ elementState, data }: { elementState: { value: string; selection: [number, number] }; data: string }) => ({
          elementState: { ...elementState, value: elementState.value.toUpperCase() },
          data: data.toUpperCase(),
        }),
      ],
    }

    const Host = defineComponent({
      components: { AppForm, FormField, TextControl },
      directives: { maskito: vMaskito },
      setup() {
        const form = useAppForm({
          defaultValues: {
            sku: '',
            slug: '',
            price: '',
            currency: '',
            phone: '',
            qty: '',
            code: '',
          },
          onSubmit: () => {},
        })
        const directCode = shallowRef('')
        return { form, customCodeMask, directCode }
      },
      template: `
        <AppForm :context="form">
          <FormField name="sku" label="SKU">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" mask="sku" data-test="mask-sku" />
            </template>
          </FormField>
          <FormField name="slug" label="Slug">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" mask="slug" data-test="mask-slug" />
            </template>
          </FormField>
          <FormField name="price" label="Price">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" prefix="¥" mask="decimal" data-test="mask-decimal" />
            </template>
          </FormField>
          <FormField name="currency" label="Currency">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" mask="currency" data-test="mask-currency" />
            </template>
          </FormField>
          <FormField name="phone" label="Phone">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" mask="phone" data-test="mask-phone" />
            </template>
          </FormField>
          <FormField name="qty" label="Qty">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" mask="integer" data-test="mask-integer" />
            </template>
          </FormField>
          <FormField name="code" label="Custom">
            <template #default="{ controlBind }">
              <TextControl v-bind="controlBind" :mask="customCodeMask" data-test="mask-custom" />
            </template>
          </FormField>
          <input v-model="directCode" v-maskito="customCodeMask" data-test="direct-maskito" />
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

    await wrapper.get('[data-test="mask-sku"]').setValue('prd--01@ab')
    await wrapper.get('[data-test="mask-slug"]').setValue('my--slug—01!')
    await wrapper.get('[data-test="mask-decimal"]').setValue('12a.345')
    await wrapper.get('[data-test="mask-currency"]').setValue('12345.67')
    await wrapper.get('[data-test="mask-phone"]').setValue('13800138000')
    await wrapper.get('[data-test="mask-integer"]').setValue('42.9abc')
    await wrapper.get('[data-test="mask-custom"]').setValue('ab-1234')
    await wrapper.get('[data-test="direct-maskito"]').setValue('xy-987z')
    await flushPromises()

    expect(wrapper.vm.form.values.value.sku).toBe('PRD-01AB')
    expect(wrapper.vm.form.values.value.slug).toBe('my-slug01')
    expect(wrapper.vm.form.values.value.price).toBe('12.34')
    expect(wrapper.vm.form.values.value.currency).toBe('12,345.67')
    expect(wrapper.vm.form.values.value.phone).toBe('138 0013 8000')
    expect(wrapper.vm.form.values.value.qty).toBe('42')
    expect(wrapper.vm.form.values.value.code).toBe('AB-123')
    expect(wrapper.vm.directCode).toBe('XY-987')

    expect(wrapper.get('[data-test="mask-decimal"]').attributes('inputmode')).toBe('decimal')
    expect(wrapper.get('[data-test="mask-integer"]').attributes('inputmode')).toBe('numeric')
    expect(wrapper.get('[data-test="mask-phone"]').attributes('inputmode')).toBe('tel')

    wrapper.unmount()
  })

  it('handles dynamic mask switching, conflict guards, clearable reset, caret preservation, and unknown presets', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const dynamicMask = shallowRef<'sku' | 'slug' | undefined>('sku')
      const dynamicVal = shallowRef('')
      const conflictVal = shallowRef('')
      const numberMaskVal = shallowRef('')
      const caretVal = shallowRef('ab--cd')

      const Host = defineComponent({
        components: { TextControl },
        setup() {
          return { dynamicMask, dynamicVal, conflictVal, numberMaskVal, caretVal }
        },
        template: `
          <div>
            <TextControl v-model="dynamicVal" :mask="dynamicMask" clearable data-test="dyn-mask" />
            <TextControl v-model="conflictVal" mask="slug" uppercase data-test="conflict-upper" />
            <TextControl v-model="numberMaskVal" mask="currency" type="number" data-test="conflict-num" />
            <TextControl v-model="caretVal" mask="slug" data-test="caret-slug" />
          </div>
        `,
      })

      const wrapper = mount(Host, { attachTo: document.body })
      await flushPromises()

      // Dynamic mask: sku -> slug -> undefined
      await wrapper.get('[data-test="dyn-mask"]').setValue('ab--01')
      await flushPromises()
      expect(dynamicVal.value).toBe('AB-01')

      dynamicMask.value = 'slug'
      await flushPromises()
      await wrapper.get('[data-test="dyn-mask"]').setValue('CD--02')
      await flushPromises()
      expect(dynamicVal.value).toBe('cd-02')

      // Clearable reset clears masked input
      await wrapper.get(`button[aria-label="${m.actions_clear()}"]`).trigger('click')
      await flushPromises()
      expect(dynamicVal.value).toBe('')
      expect((wrapper.get('[data-test="dyn-mask"]').element as HTMLInputElement).value).toBe('')

      // Clearing mask to undefined disables formatting
      dynamicMask.value = undefined
      await flushPromises()
      await wrapper.get('[data-test="dyn-mask"]').setValue('Raw_Text!')
      await flushPromises()
      expect(dynamicVal.value).toBe('Raw_Text!')

      // Conflict guards: uppercase ignored with mask, type="number" falls back to type="text"
      await wrapper.get('[data-test="conflict-upper"]').setValue('MySlug_1')
      await flushPromises()
      expect(conflictVal.value).toBe('myslug1')
      expect(wrapper.get('[data-test="conflict-num"]').attributes('type')).toBe('text')
      await wrapper.get('[data-test="conflict-num"]').setValue('1234.5')
      await flushPromises()
      expect(numberMaskVal.value).toBe('1,234.5')
      expect(warnSpy).toHaveBeenCalledTimes(2)

      // Caret position preservation when collapsing consecutive hyphens
      const slugMask = resolveTextMask('slug')!
      expect(maskitoTransform({ value: 'ab--cd', selection: [4, 4] }, slugMask)).toEqual({
        value: 'ab-cd',
        selection: [3, 3],
      })
      const caretInput = wrapper.get('[data-test="caret-slug"]').element as HTMLInputElement
      caretInput.focus()
      caretInput.value = 'ab--cd'
      caretInput.setSelectionRange(4, 4)
      caretInput.dispatchEvent(new Event('input', { bubbles: true }))
      await flushPromises()
      expect(caretVal.value).toBe('ab-cd')
      expect(caretInput.selectionStart).toBe(3)
      expect(caretInput.selectionEnd).toBe(3)

      // Unknown / prototype-key mask preset safely falls back to null
      expect(resolveTextMask('unknown' as any)).toBeNull()
      expect(resolveTextMask('toString' as any)).toBeNull()

      // Showcase schema validates defaults and rejects malformed masked inputs
      const defaults = createDefaultFormShowcaseValues()
      expect(formShowcaseValidationSchema.safeParse(defaults).success).toBe(true)
      const invalidShowcase = formShowcaseValidationSchema.safeParse({
        ...defaults,
        skuPrefix: 'a',
        urlSlug: 'Bad_Slug',
        displayCurrency: '1,23',
        contactPhone: '138 0013',
      })
      expect(invalidShowcase.success).toBe(false)
      expect(invalidShowcase.error?.issues.map((issue) => issue.path[0])).toEqual(
        expect.arrayContaining(['skuPrefix', 'urlSlug', 'displayCurrency', 'contactPhone']),
      )

      wrapper.unmount()
    } finally {
      warnSpy.mockRestore()
    }
  })
})
