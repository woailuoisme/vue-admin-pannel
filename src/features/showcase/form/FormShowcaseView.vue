<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { RotateCcw } from '@lucide/vue'
import PageHeader from '@/components/PageHeader.vue'
import { SchemaForm, type FormOperation } from '@/components/form'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { submitShowcaseProduct } from '../api'
import {
  buildAdvancedFormSchema,
  buildBasicFormSchema,
  buildLayoutFormSchema,
  buildReactiveFormSchema,
  createDefaultFormShowcaseValues,
  formShowcaseValidationSchema,
  type FormShowcaseValues,
} from './schemas'

type FormTabKey = 'basic' | 'advanced' | 'layouts' | 'reactive'

const activeTab = shallowRef<FormTabKey>('basic')
const readOnlyMode = shallowRef(false)
const inlineLabels = shallowRef(false)

const formRef = useTemplateRef<{
  reset: (next?: FormShowcaseValues) => void
  values: FormShowcaseValues
  isDirty: boolean
}>('schemaFormRef')

const operation = computed<FormOperation>(() => (readOnlyMode.value ? 'view' : 'create'))

const activeSchema = computed(() => {
  switch (activeTab.value) {
    case 'advanced':
      return buildAdvancedFormSchema()
    case 'layouts':
      return buildLayoutFormSchema()
    case 'reactive':
      return buildReactiveFormSchema()
    default:
      return buildBasicFormSchema()
  }
})

const defaultValues = createDefaultFormShowcaseValues()

const liveJsonSnapshot = computed(() =>
  JSON.stringify(formRef.value?.values ?? defaultValues, null, 2),
)

function handleTabChange(val: unknown) {
  if (val === 'basic' || val === 'advanced' || val === 'layouts' || val === 'reactive') {
    activeTab.value = val
  }
}

function handleReset() {
  formRef.value?.reset(createDefaultFormShowcaseValues())
  notify.info('已恢复初始演示数据')
}

async function handleSubmit(values: FormShowcaseValues) {
  try {
    await submitShowcaseProduct({ title: values.title, category: values.category })
    notify.success('表单校验通过并提交成功', { body: `${values.title} (${values.category})` })
  } catch (error) {
    notify.error(error instanceof Error ? error.message : '提交失败，请稍后重试')
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="表单引擎 Showcase"
      description="完整呈现 20+ 声明式表单字段、7 种响应式布局容器、动态联动规则与 Zod 实时校验（提交动作写入 MSW mock 服务端）"
    >
      <template #actions>
        <div class="flex flex-wrap items-center gap-4">
          <div class="flex items-center gap-2">
            <Switch
              id="showcase-form-readonly"
              :model-value="readOnlyMode"
              @update:model-value="readOnlyMode = Boolean($event)"
            />
            <Label for="showcase-form-readonly" class="cursor-pointer text-sm">
              只读预览模式
            </Label>
          </div>
          <div class="flex items-center gap-2">
            <Switch
              id="showcase-form-inline"
              :model-value="inlineLabels"
              @update:model-value="inlineLabels = Boolean($event)"
            />
            <Label for="showcase-form-inline" class="cursor-pointer text-sm"> 行内横向标签 </Label>
          </div>
          <Button type="button" variant="outline" size="sm" @click="handleReset">
            <RotateCcw data-icon="inline-start" />
            重置演示状态
          </Button>
        </div>
      </template>
    </PageHeader>

    <Tabs
      :model-value="activeTab"
      class="flex flex-col gap-6"
      @update:model-value="handleTabChange"
    >
      <TabsList class="w-fit flex-wrap">
        <TabsTrigger value="basic">基础与选择输入</TabsTrigger>
        <TabsTrigger value="advanced">复合与媒体编辑器</TabsTrigger>
        <TabsTrigger value="layouts">布局容器与分步向导</TabsTrigger>
        <TabsTrigger value="reactive">联动规则与校验</TabsTrigger>
      </TabsList>

      <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <Card class="xl:col-span-8">
          <CardContent class="pt-6">
            <TabsContent :value="activeTab" class="mt-0">
              <SchemaForm
                :key="`${activeTab}-${operation}-${inlineLabels}`"
                ref="schemaFormRef"
                :schema="activeSchema"
                :default-values="defaultValues"
                :validation-schema="formShowcaseValidationSchema"
                :operation="operation"
                :inline-labels="inlineLabels"
                :on-submit="handleSubmit"
              />
            </TabsContent>
          </CardContent>
        </Card>

        <Card class="xl:sticky xl:top-20 xl:col-span-4">
          <CardHeader class="flex-row items-center justify-between gap-2">
            <div class="flex flex-col gap-1">
              <CardTitle class="text-base">实时状态快照</CardTitle>
              <CardDescription class="text-xs">TanStack Form Reactive Store</CardDescription>
            </div>
            <Badge :variant="formRef?.isDirty ? 'default' : 'secondary'">
              {{ formRef?.isDirty ? '已修改' : '未变更' }}
            </Badge>
          </CardHeader>
          <CardContent>
            <pre
              class="bg-muted/60 max-h-[540px] overflow-auto rounded-md border p-3 font-mono text-xs leading-relaxed text-foreground"
              >{{ liveJsonSnapshot }}</pre>
          </CardContent>
        </Card>
      </div>
    </Tabs>
  </div>
</template>
