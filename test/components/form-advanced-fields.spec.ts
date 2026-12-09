import { defineComponent, nextTick, shallowRef } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { Sparkles, Type } from '@lucide/vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TiptapEditor } from '@/components/editor'
import {
  readSortableReorder,
  reorderArrayItem,
  type SortableDragEndEvent,
} from '@/components/form/sortable/sortable-utils'
import {
  AppForm,
  CheckboxListControl,
  ColorPickerControl,
  ComboboxControl,
  DatePickerControl,
  FormBlocks,
  FormField,
  FormRepeater,
  KeyValueControl,
  RadioGroupControl,
  SelectControl,
  SliderControl,
  TextControl,
  ToggleButtonsControl,
  useAppForm,
  type FormBlockDef,
  type FormValues,
} from '@/components/form'
import CodeControl from '@/components/form/controls/CodeControl.vue'
import FileUploadControl from '@/components/form/controls/FileUploadControl.vue'
import SortableItemRow from '@/components/form/sortable/SortableItemRow.vue'
import SortableListContainer from '@/components/form/sortable/SortableListContainer.vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldLegend, FieldSet } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { setAppLocale } from '@/locales'
import { m } from '@/paraglide/messages'

describe('Scheme 2 Form Controls, Sortable Repeater/Blocks & Reactive Context', () => {
  afterEach(() => {
    setAppLocale('zh-CN')
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('renders FieldSet/Alert layouts, respects operation, triggers suffixAction & @change propagation', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()

    const Host = defineComponent({
      components: {
        Alert,
        AlertDescription,
        AlertTitle,
        AppForm,
        Button,
        ColorPickerControl,
        FieldLegend,
        FieldSet,
        FormField,
        SliderControl,
        Sparkles,
        TextControl,
        Tooltip,
        TooltipContent,
        TooltipProvider,
        TooltipTrigger,
      },
      setup() {
        const ctx = useAppForm({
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
        })
        return { ctx }
      },
      template: `
        <AppForm :context="ctx">
          <Alert>
            <AlertTitle>配置说明</AlertTitle>
            <AlertDescription>编辑模式下自动锁定编号，新建模式显示生成按钮。</AlertDescription>
          </Alert>

          <FieldSet>
            <FieldLegend>基础控制区</FieldLegend>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField name="secret" label="密钥">
                <template #default="{ controlBind, setValue }">
                  <TextControl v-bind="controlBind" type="password" revealable data-test="secret-input">
                    <template #suffix-action>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger as-child>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label="生成默认密钥"
                              @click="setValue('SEC-999')"
                            >
                              <Sparkles />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>生成默认密钥</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </template>
                  </TextControl>
                </template>
              </FormField>

              <FormField
                name="sourceName"
                label="名称"
                @change="(v) => ctx.setFieldValue('slugPreview', String(v ?? '').toLowerCase())"
              >
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" data-test="source-input" />
                </template>
              </FormField>

              <FormField name="slugPreview" label="自动派生 Slug">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" data-test="slug-input" />
                </template>
              </FormField>

              <FormField v-if="ctx.operation.value === 'create'" name="createOnlyNote" label="仅新建可见说明">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>

              <FormField v-if="ctx.operation.value !== 'create'" name="editOnlyAudit" label="仅编辑可见审计">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </div>
          </FieldSet>

          <div class="flex flex-col gap-4 sm:flex-row">
            <FormField name="discountRange" label="折扣区间" class="flex-1">
              <template #default="{ controlBind }">
                <SliderControl v-bind="controlBind" range :min="0" :max="100" unit="%" />
              </template>
            </FormField>
            <FormField name="brandColor" label="主题色" class="flex-1">
              <template #default="{ controlBind }">
                <ColorPickerControl v-bind="controlBind" :swatches="['#3b82f6', '#10b981']" />
              </template>
            </FormField>
          </div>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

    expect(wrapper.text()).toContain('配置说明')
    expect(wrapper.text()).toContain('基础控制区')
    expect(wrapper.text()).toContain('15 - 75 %')
    expect(wrapper.text()).toContain('仅新建可见说明')
    expect(wrapper.text()).not.toContain('仅编辑可见审计')

    const genBtn = wrapper.find('button[aria-label="生成默认密钥"]')
    expect(genBtn.exists()).toBe(true)
    await genBtn.trigger('click')
    await flushPromises()

    const secretInput = wrapper.get('[data-test="secret-input"]')
    expect((secretInput.element as HTMLInputElement).type).toBe('password')
    expect((secretInput.element as HTMLInputElement).value).toBe('SEC-999')

    const revealBtn = wrapper.find(`button[aria-label="${m.form_show_password()}"]`)
    await revealBtn.trigger('click')
    expect((secretInput.element as HTMLInputElement).type).toBe('text')

    await wrapper.get('[data-test="source-input"]').setValue('PRO-PLAN')
    await flushPromises()
    expect((wrapper.get('[data-test="slug-input"]').element as HTMLInputElement).value).toBe('pro-plan')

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

  it('supports CheckboxListControl bulk toggle, RadioGroupControl cards, ToggleButtonsControl, and DatePickerControl range', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()

    const Host = defineComponent({
      components: {
        AppForm,
        CheckboxListControl,
        DatePickerControl,
        FormField,
        RadioGroupControl,
        ToggleButtonsControl,
      },
      setup() {
        const ctx = useAppForm({
          defaultValues: {
            features: ['vue'],
            plan: 'cloud',
            channels: ['web'],
            period: { start: '2026-05-01', end: '2026-05-07' },
          },
          onSubmit,
        })
        return { ctx }
      },
      template: `
        <AppForm :context="ctx">
          <FormField name="features" label="启用特性" omit-label-for>
            <template #default="{ controlBind, labelId }">
              <CheckboxListControl
                v-bind="controlBind"
                :label-id="labelId"
                searchable
                bulk-toggleable
                :options="[
                  { label: 'Vue 3', value: 'vue', description: '响应式核心' },
                  { label: 'TypeScript', value: 'ts', description: '类型检查' },
                ]"
              />
            </template>
          </FormField>
          <FormField name="plan" label="部署模式" omit-label-for>
            <template #default="{ controlBind, labelId }">
              <RadioGroupControl
                v-bind="controlBind"
                :label-id="labelId"
                cards
                :options="[
                  { label: '云托管', value: 'cloud' },
                  { label: '私有化', value: 'onprem' },
                ]"
              />
            </template>
          </FormField>
          <FormField name="channels" label="分发渠道" omit-label-for>
            <template #default="{ controlBind, labelId }">
              <ToggleButtonsControl
                v-bind="controlBind"
                :label-id="labelId"
                multiple
                :options="[
                  { label: 'Web', value: 'web' },
                  { label: 'Mobile', value: 'mobile' },
                ]"
              />
            </template>
          </FormField>
          <FormField name="period" label="活动周期">
            <template #default="{ controlBind }">
              <DatePickerControl v-bind="controlBind" mode="range" clearable />
            </template>
          </FormField>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()
    expect(wrapper.text()).toContain('2026-05-01 ~ 2026-05-07')

    const selectAllBtn = wrapper.findAll('button').find((b) => b.text() === m.form_select_all())
    expect(selectAllBtn).toBeTruthy()
    await selectAllBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]?.features).toEqual(['vue', 'ts'])
    wrapper.unmount()
  })

  it('validates KeyValueControl duplicate keys, FileUploadControl size limits, TiptapEditor safe markdown, and CodeControl tab indent', async () => {
    const kvSpy = vi.fn<(v: unknown) => void>()
    const kvWrapper = mount(KeyValueControl, {
      props: {
        id: 'kv-test',
        modelValue: { env: 'prod' },
        reorderable: true,
        'onUpdate:modelValue': kvSpy,
      },
    })

    const addRowBtn = kvWrapper.findAll('button').find((b) => b.text().includes(m.form_add_row()))
    await addRowBtn!.trigger('click')
    const keyInputs = kvWrapper.findAll('input')
    expect(keyInputs).toHaveLength(4)
    expect(kvWrapper.findAll(`button[aria-label="${m.form_drag_to_reorder()}"]`)).toHaveLength(2)

    await keyInputs[2]!.setValue('env')
    await nextTick()
    expect(kvWrapper.text()).toContain(m.form_duplicate_key_error())

    await keyInputs[2]!.setValue('region')
    await keyInputs[3]!.setValue('cn-east')
    const kvMoveUp = kvWrapper.findAll(`button[aria-label="${m.table_move_up()}"]`)
    await kvMoveUp[1]!.trigger('click')
    expect(Object.keys(kvSpy.mock.calls.at(-1)?.[0] ?? {})).toEqual(['region', 'env'])

    const kvDeletes = kvWrapper.findAll(`button[aria-label="${m.actions_delete()}"]`)
    await kvDeletes[0]!.trigger('click')
    expect(kvSpy.mock.calls.at(-1)?.[0]).toEqual({ env: 'prod' })
    kvWrapper.unmount()

    const fileWrapper = mount(FileUploadControl, {
      props: {
        id: 'upload-test',
        modelValue: null,
        maxSizeKb: 1,
      },
    })
    const bigFile = new File(['x'.repeat(2048)], 'big.png', { type: 'image/png' })
    const fileInput = fileWrapper.find('input[type="file"]')
    Object.defineProperty(fileInput.element, 'files', { value: [bigFile], configurable: true })
    await fileInput.trigger('change')
    await flushPromises()
    expect(fileWrapper.text()).toContain(m.form_file_too_large({ size: 1 }))
    fileWrapper.unmount()

    const mdSpy = vi.fn<(val: unknown) => void>()
    const mdWrapper = mount(TiptapEditor, {
      props: {
        id: 'md-test',
        outputFormat: 'markdown',
        showViewModeToggle: true,
        modelValue: '**hello** [xss](javascript:alert(1))',
        'onUpdate:modelValue': mdSpy,
      },
    })
    await flushPromises()
    await nextTick()
    expect(mdWrapper.find('strong').text()).toBe('hello')
    expect(mdWrapper.find('a').exists()).toBe(false)
    const sourceBtn = mdWrapper.find(`button[aria-label="${m.form_editor_source()}"]`)
    await sourceBtn.trigger('click')
    await nextTick()
    expect((mdWrapper.find('textarea').element as HTMLTextAreaElement).value).toContain('**hello**')
    mdWrapper.unmount()

    const codeSpy = vi.fn<(val: unknown) => void>()
    const codeWrapper = mount(CodeControl, {
      props: {
        id: 'code-test',
        modelValue: 'const a = 1',
        language: 'typescript',
        'onUpdate:modelValue': codeSpy,
      },
    })
    const codeTextarea = codeWrapper.find('textarea')
    ;(codeTextarea.element as HTMLTextAreaElement).setSelectionRange(0, 0)
    await codeTextarea.trigger('keydown', { key: 'Tab' })
    expect(codeSpy).toHaveBeenCalled()
    expect(codeSpy.mock.calls[0]?.[0]).toContain('  const a = 1')
    codeWrapper.unmount()
  })

  it('supports FormBlocks polymorphic blocks and FormRepeater reorder/clone/collapse workflows', async () => {
    const blocks: FormBlockDef[] = [
      {
        type: 'heading',
        label: '标题区块',
        icon: Type,
        defaultData: () => ({ text: '默认标题' }),
      },
    ]

    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const Host = defineComponent({
      components: { AppForm, FormBlocks, FormField, FormRepeater, TextControl, TiptapEditor },
      setup() {
        const ctx = useAppForm({
          defaultValues: {
            sections: [{ type: 'heading', data: { text: '首屏标题' } }],
            tags: [{ code: 'A1' }],
            summary: '',
          },
          onSubmit,
        })
        return { ctx, blocks }
      },
      template: `
        <AppForm :context="ctx">
          <FormBlocks name="sections" label="内容区块" :blocks="blocks" cloneable collapsible>
            <template #block-heading="{ fieldName }">
              <FormField :name="fieldName('text')" label="标题内容">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </template>
          </FormBlocks>

          <FormRepeater
            name="tags"
            label="配置项"
            reorderable
            cloneable
            collapsible
            :default-item="() => ({ code: 'NEW' })"
          >
            <template #item="{ fieldName }">
              <FormField :name="fieldName('code')" label="代码">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </template>
          </FormRepeater>

          <FormField name="summary" label="富文本摘要">
            <template #default="{ controlBind }">
              <TiptapEditor v-bind="controlBind" />
            </template>
          </FormField>
        </AppForm>
      `,
    })

    const wrapper = mount(Host, { attachTo: document.body })
    await flushPromises()

    const builderComp = wrapper.findComponent(FormBlocks)
    const cloneBlockBtn = builderComp.find(`button[aria-label="${m.form_clone_item()}"]`)
    await cloneBlockBtn.trigger('click')
    await flushPromises()
    expect(builderComp.text()).toContain('#2')

    const repeaterComp = wrapper.findComponent(FormRepeater)
    const cloneRowBtn = repeaterComp.find(`button[aria-label="${m.form_clone_item()}"]`)
    await cloneRowBtn.trigger('click')
    await flushPromises()
    expect(repeaterComp.text()).toContain('#2')
    expect(repeaterComp.findAll(`button[aria-label="${m.form_drag_to_reorder()}"]`)).toHaveLength(2)
    expect(builderComp.findAll(`button[aria-label="${m.form_drag_to_reorder()}"]`)).toHaveLength(2)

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

    const repeaterDeleteBtns = repeaterComp.findAll(`button[aria-label="${m.actions_delete()}"]`)
    await repeaterDeleteBtns[1]!.trigger('click')
    expect(repeaterComp.findAll('input')).toHaveLength(1)
    wrapper.unmount()
  })

  it('supports compact FormRepeater rail layout, reorder buttons, and reorderArrayItem boundaries', async () => {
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
    const CompactHost = defineComponent({
      components: { AppForm, FormField, FormRepeater, TextControl },
      setup() {
        const ctx = useAppForm({
          defaultValues: {
            ingredients: [{ name: 'Alpha' }, { name: 'Beta' }],
          },
          onSubmit,
        })
        return { ctx }
      },
      template: `
        <AppForm :context="ctx">
          <FormRepeater
            name="ingredients"
            label="Ingredients"
            compact
            reorderable
            :columns="1"
            :default-item="() => ({ name: 'Gamma' })"
          >
            <template #item="{ fieldName }">
              <FormField :name="fieldName('name')" label="Name">
                <template #default="{ controlBind }">
                  <TextControl v-bind="controlBind" />
                </template>
              </FormField>
            </template>
          </FormRepeater>
        </AppForm>
      `,
    })

    const compactWrapper = mount(CompactHost, { attachTo: document.body })
    await flushPromises()
    const repeaterComp = compactWrapper.findComponent(FormRepeater)

    expect(repeaterComp.text()).not.toContain('#1')
    const dragHandles = repeaterComp.findAll(`button[aria-label="${m.form_drag_to_reorder()}"]`)
    expect(dragHandles).toHaveLength(2)

    const moveDownButtons = repeaterComp.findAll(`button[aria-label="${m.table_move_down()}"]`)
    await moveDownButtons[0]!.trigger('click')
    await compactWrapper.find('form').trigger('submit')
    await flushPromises()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0]?.[0]?.ingredients).toEqual([{ name: 'Beta' }, { name: 'Alpha' }])
    compactWrapper.unmount()
  })

  it('keeps KeyValueControl blank/duplicate rows and blocks submit without nested Field', async () => {
    const onSubmit = vi.fn<(vals: FormValues) => void>()
    const Host = defineComponent({
      components: { AppForm, FormField, KeyValueControl },
      setup() {
        const ctx = useAppForm({
          defaultValues: { meta: { env: 'prod' } },
          onSubmit,
        })
        return { ctx }
      },
      template: `
        <AppForm :context="ctx">
          <FormField name="meta" label="Meta" omit-label-for>
            <template #default="{ controlBind }">
              <KeyValueControl v-bind="controlBind" />
            </template>
          </FormField>
        </AppForm>
      `,
    })

    const wrapper = mount(Host)
    await flushPromises()

    const kvComp = wrapper.findComponent(KeyValueControl)
    expect(wrapper.findAll('[data-slot="field"]')).toHaveLength(1)

    const addRowBtn = kvComp.findAll('button').find((b) => b.text().includes(m.form_add_row()))
    await addRowBtn!.trigger('click')
    await flushPromises()

    const inputs = kvComp.findAll('input')
    expect(inputs).toHaveLength(4)
    await inputs[2]!.setValue('env')
    await flushPromises()

    expect(kvComp.findAll('input')).toHaveLength(4)
    expect(wrapper.findAll('[data-slot="field-error"]')).toHaveLength(1)
    expect(wrapper.text()).toContain(m.form_duplicate_key_error())

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(onSubmit).not.toHaveBeenCalled()

    await inputs[2]!.setValue('region')
    await flushPromises()
    expect(wrapper.findAll('[data-slot="field-error"]')).toHaveLength(0)
    wrapper.unmount()
  })

  it('supports FormRepeater debounced @change, subfield clearOnHide, dynamic SortableItemRow, empty SelectControl, and ComboboxControl async cache', async () => {
    vi.useFakeTimers()
    try {
      const capturedRowSnapshots: FormValues[] = []
      const onSubmit = vi.fn<(vals: FormValues) => void>()

      const Host = defineComponent({
        components: { AppForm, FormField, FormRepeater, Switch, TextControl },
        setup() {
          const ctx = useAppForm({
            defaultValues: {
              lines: [{ qty: '2', tag: 'init', showNote: true, note: 'keep-until-hidden', summary: '' }],
            },
            onSubmit,
          })
          return { ctx, capturedRowSnapshots }
        },
        template: `
          <AppForm :context="ctx">
            <FormRepeater name="lines" label="Lines" :default-item="() => ({ qty: '1', note: '', showNote: true, summary: '' })">
              <template #item="{ fieldName, item, index }">
                <FormField
                  :name="fieldName('qty')"
                  label="Qty"
                  :debounce-ms="150"
                  @change="() => {
                    const row = ctx.values.value.lines[index]
                    capturedRowSnapshots.push({ ...row })
                    ctx.setFieldValue(fieldName('summary'), row.qty + 'x' + row.tag)
                  }"
                >
                  <template #default="{ controlBind }">
                    <TextControl v-bind="controlBind" data-test="line-qty" />
                  </template>
                </FormField>
                <FormField :name="fieldName('tag')" label="Tag">
                  <template #default="{ controlBind }">
                    <TextControl v-bind="controlBind" data-test="line-tag" />
                  </template>
                </FormField>
                <FormField :name="fieldName('showNote')" label="Show Note">
                  <template #default="{ id, value, setValue }">
                    <Switch :id="id" :model-value="Boolean(value)" @update:model-value="setValue" />
                  </template>
                </FormField>
                <FormField v-if="item.showNote" :name="fieldName('note')" label="Note" clear-on-hide>
                  <template #default="{ controlBind }">
                    <TextControl v-bind="controlBind" />
                  </template>
                </FormField>
                <FormField :name="fieldName('summary')" label="Summary">
                  <template #default="{ controlBind }">
                    <TextControl v-bind="controlBind" data-test="line-summary" />
                  </template>
                </FormField>
              </template>
            </FormRepeater>
          </AppForm>
        `,
      })

      const wrapper = mount(Host)
      await flushPromises()

      await wrapper.get('[data-test="line-qty"]').setValue('5')
      await wrapper.get('[data-test="line-tag"]').setValue('updated')
      vi.advanceTimersByTime(160)
      await flushPromises()

      expect(capturedRowSnapshots).toHaveLength(1)
      expect(capturedRowSnapshots[0]?.tag).toBe('updated')
      expect((wrapper.get('[data-test="line-summary"]').element as HTMLInputElement).value).toBe('5xupdated')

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

    const reorderableRef = shallowRef(false)
    const sortableWrapper = mount({
      components: { SortableListContainer, SortableItemRow },
      setup: () => ({ reorderableRef }),
      template: `
        <SortableListContainer :reorderable="reorderableRef">
          <SortableItemRow item-id="row-1" :index="0" :can-drag="reorderableRef">
            <div>Row 1</div>
          </SortableItemRow>
        </SortableListContainer>
      `,
    })
    expect(sortableWrapper.find(`button[aria-label="${m.form_drag_to_reorder()}"]`).exists()).toBe(false)
    reorderableRef.value = true
    await nextTick()
    expect(sortableWrapper.find(`button[aria-label="${m.form_drag_to_reorder()}"]`).exists()).toBe(true)
    reorderableRef.value = false
    await nextTick()
    expect(sortableWrapper.find(`button[aria-label="${m.form_drag_to_reorder()}"]`).exists()).toBe(false)
    sortableWrapper.unmount()

    const emptySelectWrapper = mount(SelectControl, {
      attachTo: document.body,
      props: {
        id: 'empty-sel',
        modelValue: null,
        nullableLabel: 'Clear Choice',
        options: [],
      },
    })
    await emptySelectWrapper.find('button[role="combobox"]').trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Clear Choice')
    emptySelectWrapper.unmount()

    const allUsers = [
      { value: 'u1', label: 'Alice Chen' },
      { value: 'u2', label: 'Bob Wang' },
    ]
    const fetchSpy = vi.fn<(query: string) => Promise<typeof allUsers>>(async (query) => {
      const q = query.trim().toLowerCase()
      return q ? allUsers.filter((u) => u.label.toLowerCase().includes(q)) : allUsers
    })
    const comboWrapper = mount(ComboboxControl, {
      attachTo: document.body,
      props: {
        id: 'async-combo',
        modelValue: 'u1',
        asyncOptions: fetchSpy,
      },
    })
    await vi.waitFor(() => {
      expect(comboWrapper.find('button[role="combobox"]').text()).toContain('Alice Chen')
    })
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

    expect(comboWrapper.find('button[role="combobox"]').text()).toContain('Alice Chen')
    comboWrapper.unmount()
  })
})
