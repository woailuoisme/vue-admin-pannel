<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { RotateCcw } from '@lucide/vue'
import { AppForm, useAppForm, type FormOperation } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { createEnumSetter } from '@/lib/reactive'
import { submitShowcaseProduct } from '../api'
import FormAdvancedTab from './FormAdvancedTab.vue'
import FormBasicTab from './FormBasicTab.vue'
import FormLayoutsTab from './FormLayoutsTab.vue'
import FormReactiveTab from './FormReactiveTab.vue'
import { createDefaultFormShowcaseValues, formShowcaseValidationSchema, type FormShowcaseValues } from './schemas'

type FormTabKey = 'basic' | 'advanced' | 'layouts' | 'reactive'

const activeTab = shallowRef<FormTabKey>('basic')
const readOnlyMode = shallowRef(false)
const inlineLabels = shallowRef(false)

const operation = computed<FormOperation>(() => (readOnlyMode.value ? 'view' : 'create'))

const formTabs: ReadonlyArray<{ key: FormTabKey; label: string }> = [
  { key: 'basic', label: '基础与选择输入' },
  { key: 'advanced', label: '复合与媒体编辑器' },
  { key: 'layouts', label: '布局容器与分步向导' },
  { key: 'reactive', label: '联动规则与校验' },
]

const defaultValues = createDefaultFormShowcaseValues()

const formContext = useAppForm<FormShowcaseValues>({
  defaultValues,
  schema: formShowcaseValidationSchema,
  operation,
  inlineLabels,
  onSubmit: async (values) => {
    await submitShowcaseProduct({ title: values.title, category: values.category })
    formContext.reset(values)
    notify.success('表单校验通过并提交成功', { body: `${values.title} (${values.category})` })
  },
})

const liveJsonSnapshot = computed(() => JSON.stringify(formContext.values.value ?? defaultValues, null, 2))

const handleTabChange = createEnumSetter<FormTabKey>(['basic', 'advanced', 'layouts', 'reactive'], (val) => {
  activeTab.value = val
})

function handleReset() {
  formContext.reset(createDefaultFormShowcaseValues())
  notify.info('已恢复初始演示数据')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="表单引擎 Showcase"
      description="完整呈现 20+ 独立表单控件、响应式布局容器、动态联动规则与 Zod 实时校验（提交动作写入 MSW mock 服务端）"
    >
      <template #actions>
        <div class="flex flex-wrap items-center gap-4">
          <Field orientation="horizontal" class="w-auto gap-2">
            <Switch
              id="showcase-form-readonly"
              :model-value="readOnlyMode"
              @update:model-value="readOnlyMode = Boolean($event)"
            />
            <FieldLabel for="showcase-form-readonly" class="cursor-pointer text-sm"> 只读预览模式 </FieldLabel>
          </Field>
          <Field orientation="horizontal" class="w-auto gap-2">
            <Switch
              id="showcase-form-inline"
              :model-value="inlineLabels"
              @update:model-value="inlineLabels = Boolean($event)"
            />
            <FieldLabel for="showcase-form-inline" class="cursor-pointer text-sm"> 行内横向标签 </FieldLabel>
          </Field>
          <Button type="button" variant="outline" size="sm" @click="handleReset">
            <RotateCcw data-icon="inline-start" />
            重置演示状态
          </Button>
        </div>
      </template>
    </PageHeader>

    <Tabs :model-value="activeTab" class="flex flex-col gap-6" @update:model-value="handleTabChange">
      <TabsList class="w-fit flex-wrap">
        <TabsTrigger v-for="tab in formTabs" :key="tab.key" :value="tab.key">{{ tab.label }}</TabsTrigger>
      </TabsList>

      <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <Card class="xl:col-span-8">
          <CardContent>
            <AppForm :context="formContext" hide-submit-footer floating-unsaved-bar warn-on-unsaved-changes>
              <TabsContent value="basic">
                <FormBasicTab v-if="activeTab === 'basic'" />
              </TabsContent>
              <TabsContent value="advanced">
                <FormAdvancedTab v-if="activeTab === 'advanced'" />
              </TabsContent>
              <TabsContent value="layouts">
                <FormLayoutsTab v-if="activeTab === 'layouts'" />
              </TabsContent>
              <TabsContent value="reactive">
                <FormReactiveTab v-if="activeTab === 'reactive'" />
              </TabsContent>
            </AppForm>
          </CardContent>
        </Card>

        <Card class="xl:sticky xl:top-20 xl:col-span-4">
          <CardHeader>
            <CardTitle class="text-base">实时状态快照</CardTitle>
            <CardDescription class="text-xs">TanStack Form Reactive Store</CardDescription>
            <CardAction>
              <Badge :variant="formContext.isDirty.value ? 'default' : 'secondary'">
                {{ formContext.isDirty.value ? '已修改' : '未变更' }}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <pre
              class="max-h-[540px] overflow-auto rounded-md border bg-muted/60 p-3 font-mono text-xs leading-relaxed text-foreground"
              >{{ liveJsonSnapshot }}</pre>
          </CardContent>
        </Card>
      </div>
    </Tabs>
  </div>
</template>
