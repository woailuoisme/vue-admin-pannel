<script setup lang="ts">
import { shallowRef } from 'vue'
import { Layers } from '@lucide/vue'
import { SectionCard } from '@/components/display'
import {
  FormField,
  FormWizard,
  RadioGroupControl,
  SelectControl,
  TextareaAutosize,
  type FormWizardStep,
} from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldGroup, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CATEGORY_OPTIONS, REGION_OPTIONS } from './schemas'

const nestedTab = shallowRef('general')

const wizardSteps: readonly FormWizardStep[] = [
  {
    key: 'org',
    label: '1. 组织信息',
    description: '校验组织名称至少 2 个字符',
    validateFields: ['wizardOrg'],
  },
  {
    key: 'plan',
    label: '2. 选择版本',
    description: '挑选运行规格',
  },
  {
    key: 'confirm',
    label: '3. 确认开通',
    description: '核验并提交',
  },
]
</script>

<template>
  <div class="flex flex-col gap-5">
    <Alert>
      <Layers />
      <AlertTitle>原生模板布局与分步向导组合</AlertTitle>
      <AlertDescription>
        直接使用 Tailwind v4 Grid / Flex、shadcn-vue FieldSet / Tabs、SectionCard 与 FormWizard 自由编排任意嵌套表单。
      </AlertDescription>
    </Alert>

    <SectionCard title="可折叠 SectionCard 与 FieldSet + Flex 横向布局" collapsible default-open :columns="1">
      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <FormField name="layoutTitle" label="应用标题">
          <template #default="{ ariaBind, value, setValue }">
            <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
          </template>
        </FormField>

        <FormField name="layoutEmail" label="联系邮箱">
          <template #default="{ ariaBind, value, setValue }">
            <Input v-bind="ariaBind" type="email" :model-value="String(value ?? '')" @update:model-value="setValue" />
          </template>
        </FormField>

        <FormField name="layoutDomain" label="绑定域名">
          <template #default="{ ariaBind, value, setValue }">
            <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
          </template>
        </FormField>
      </div>

      <FieldSet class="rounded-lg border p-4">
        <FieldLegend variant="label">Flex 自适应横向编排</FieldLegend>
        <div class="flex flex-col gap-4 sm:flex-row">
          <FormField name="category" label="分类" class="flex-1">
            <template #default="{ controlBind }">
              <SelectControl v-bind="controlBind" :options="CATEGORY_OPTIONS" />
            </template>
          </FormField>
          <FormField name="region" label="区域" class="flex-1">
            <template #default="{ controlBind }">
              <SelectControl v-bind="controlBind" :options="REGION_OPTIONS" />
            </template>
          </FormField>
        </div>
      </FieldSet>
    </SectionCard>

    <Tabs v-model="nestedTab" class="flex flex-col gap-4">
      <TabsList class="w-fit">
        <TabsTrigger value="general" class="gap-1.5">
          基础信息卡
          <Badge variant="secondary" class="px-1.5 py-0 text-[10px]">2</Badge>
        </TabsTrigger>
        <TabsTrigger value="notes">附加备注卡</TabsTrigger>
      </TabsList>

      <TabsContent value="general">
        <FieldGroup class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField name="tabSiteTitle" label="站点显示名">
            <template #default="{ ariaBind, value, setValue }">
              <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
            </template>
          </FormField>
          <FormField name="tabPrimaryDomain" label="主域名">
            <template #default="{ ariaBind, value, setValue }">
              <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
            </template>
          </FormField>
        </FieldGroup>
      </TabsContent>

      <TabsContent value="notes">
        <FormField name="layoutNotes" label="配置备注">
          <template #default="{ controlBind }">
            <TextareaAutosize v-bind="controlBind" :rows="3" />
          </template>
        </FormField>
      </TabsContent>
    </Tabs>

    <FormWizard :steps="wizardSteps" submit-label="完成向导校验">
      <template #step-org>
        <FormField name="wizardOrg" label="组织名称" required>
          <template #default="{ ariaBind, value, setValue }">
            <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
          </template>
        </FormField>
      </template>

      <template #step-plan>
        <FormField name="wizardPlan" label="版本规格" omit-label-for>
          <template #default="{ controlBind, labelId }">
            <RadioGroupControl
              v-bind="controlBind"
              :label-id="labelId"
              inline
              :options="[
                { label: '标准版', value: 'standard' },
                { label: '企业版', value: 'enterprise' },
              ]"
            />
          </template>
        </FormField>
      </template>

      <template #step-confirm>
        <FormField name="wizardConfirm" label="确认向导配置">
          <template #default="{ id, value, setValue, disabled }">
            <div class="flex items-center gap-2.5 py-1">
              <Checkbox
                :id="id"
                :model-value="Boolean(value)"
                :disabled="disabled"
                @update:model-value="(next) => setValue(Boolean(next))"
              />
              <span class="text-sm leading-none">我已核对组织与方案信息并确认执行</span>
            </div>
          </template>
        </FormField>
      </template>
    </FormWizard>
  </div>
</template>
