<script setup lang="ts">
import { Sparkles, Tag, Wand2 } from '@lucide/vue'
import { SectionCard } from '@/components/display'
import { SafeTooltip } from '@/components/feedback'
import {
  CheckboxListControl,
  ColorPickerControl,
  ComboboxControl,
  DatePickerControl,
  FormField,
  NumberControl,
  RadioGroupControl,
  SelectControl,
  SliderControl,
  TagsControl,
  TextControl,
  TextareaAutosize,
  ToggleButtonsControl,
  useAppFormContext,
  type DatePickerPreset,
} from '@/components/form'
import { Checkbox } from '@/components/ui/checkbox'
import { InputGroupButton } from '@/components/ui/input-group'
import { Switch } from '@/components/ui/switch'
import { formatLocalDateInput } from '@/lib/date'
import { CATEGORY_OPTIONS, REGION_OPTIONS, type FormShowcaseValues } from './schemas'

const ctx = useAppFormContext<FormShowcaseValues>()

const datePresets: readonly DatePickerPreset[] = [
  { label: '今天', value: () => formatLocalDateInput() },
  { label: '2026年底', value: () => '2026-12-31' },
]

function generateSkuPrefix() {
  const suffix = String(Math.floor(100 + Math.random() * 900))
  ctx.setFieldValue('skuPrefix', `SKU-${suffix}`)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <SectionCard
      title="文本、前缀操作与数值输入"
      description="展示 TextControl 多种增强（清空/复制/密文切换/Maskito 掩码格式化/行内动作）与 Slider"
      :icon="Sparkles"
      :columns="2"
    >
      <FormField name="title" label="商品名称" required>
        <template #default="{ controlBind }">
          <TextControl
            v-bind="controlBind"
            placeholder="输入产品标题..."
            clearable
            copyable
            :max-length="80"
            :datalist="['Keychron Q1 Pro', 'HHKB Professional', 'LG UltraFine 27']"
          />
        </template>
      </FormField>

      <FormField name="skuPrefix" label="SKU 编码前缀">
        <template #default="{ controlBind, disabled }">
          <TextControl v-bind="controlBind" mask="sku" prefix="#">
            <template #suffix-action>
              <SafeTooltip content="自动生成编号">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="自动生成编号"
                  :disabled="disabled"
                  @click="generateSkuPrefix"
                >
                  <Wand2 />
                </InputGroupButton>
              </SafeTooltip>
            </template>
          </TextControl>
        </template>
      </FormField>

      <FormField name="urlSlug" label="URL Slug (Maskito 小写标识)">
        <template #default="{ controlBind }">
          <TextControl v-bind="controlBind" mask="slug" placeholder="my-product-slug" clearable />
        </template>
      </FormField>

      <FormField name="displayCurrency" label="千分位金额 (Maskito Currency)">
        <template #default="{ controlBind }">
          <TextControl v-bind="controlBind" mask="currency" prefix="¥" clearable />
        </template>
      </FormField>

      <FormField name="contactPhone" label="联系手机 (Maskito 分段掩码)">
        <template #default="{ controlBind }">
          <TextControl v-bind="controlBind" mask="phone" placeholder="138 0013 8000" clearable />
        </template>
      </FormField>

      <FormField name="secretToken" label="API 访问密钥">
        <template #default="{ controlBind }">
          <TextControl v-bind="controlBind" type="password" revealable copyable />
        </template>
      </FormField>

      <FormField name="priceYuan" label="标准售价 (元)">
        <template #default="{ controlBind }">
          <NumberControl v-bind="controlBind" :min="0" :max="99999" :step="10" />
        </template>
      </FormField>

      <FormField name="discountRange" label="折扣预算区间" omit-label-for>
        <template #default="{ controlBind, labelId }">
          <SliderControl v-bind="controlBind" :label-id="labelId" range :min="0" :max="100" :step="5" unit="%" />
        </template>
      </FormField>

      <FormField name="accentColor" label="主题品牌色">
        <template #default="{ controlBind }">
          <ColorPickerControl
            v-bind="controlBind"
            :swatches="['#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed']"
          />
        </template>
      </FormField>

      <FormField name="summary" label="产品摘要描述" span="full">
        <template #default="{ controlBind }">
          <TextareaAutosize v-bind="controlBind" :rows="3" autosize :max-length="200" />
        </template>
      </FormField>
    </SectionCard>

    <SectionCard
      title="选择器、日期与布尔交互控件"
      description="展示 Select / Combobox / Radio Cards / ToggleButtons / CheckboxList / DatePicker / Tags"
      :icon="Tag"
      :columns="2"
    >
      <FormField name="category" label="所属类目">
        <template #default="{ controlBind }">
          <SelectControl v-bind="controlBind" :options="CATEGORY_OPTIONS" nullable-label="未分类" />
        </template>
      </FormField>

      <FormField name="region" label="首选发货区域 (Combobox)">
        <template #default="{ controlBind }">
          <ComboboxControl v-bind="controlBind" :options="REGION_OPTIONS" clearable />
        </template>
      </FormField>

      <FormField name="publishChannel" label="发布渠道 (ToggleButtons)" omit-label-for>
        <template #default="{ controlBind, labelId }">
          <ToggleButtonsControl
            v-bind="controlBind"
            :label-id="labelId"
            :options="[
              { label: 'Web 端', value: 'web' },
              { label: 'App 端', value: 'app' },
              { label: '全渠道', value: 'all' },
            ]"
            :colors="{ web: 'primary', app: 'success', all: 'warning' }"
          />
        </template>
      </FormField>

      <FormField name="tags" label="特征标签 (Tags)" omit-label-for>
        <template #default="{ controlBind }">
          <TagsControl
            v-bind="controlBind"
            :max-tags="6"
            :suggestions="['无线三模', 'HotSwap', 'RGB', '静音轴体', '铝合金']"
          />
        </template>
      </FormField>

      <FormField name="publishDate" label="计划上架日期">
        <template #default="{ controlBind }">
          <DatePickerControl v-bind="controlBind" clearable :presets="datePresets" />
        </template>
      </FormField>

      <FormField name="campaignWindow" label="活动时间窗 (Range)">
        <template #default="{ controlBind }">
          <DatePickerControl v-bind="controlBind" mode="range" clearable />
        </template>
      </FormField>

      <FormField name="billingTier" label="计费方案 (Radio Cards)" omit-label-for span="full">
        <template #default="{ controlBind, labelId }">
          <RadioGroupControl
            v-bind="controlBind"
            :label-id="labelId"
            cards
            :columns="3"
            :options="[
              { label: '基础版', value: 'starter', description: '适用于轻量团队试用' },
              { label: '专业版', value: 'pro', description: '含高级自动化与统计图表' },
              { label: '企业版', value: 'enterprise', description: '私有部署与 SLA 保障' },
            ]"
          />
        </template>
      </FormField>

      <FormField name="capabilities" label="特性开关集合 (CheckboxList)" omit-label-for span="full">
        <template #default="{ controlBind, labelId }">
          <CheckboxListControl
            v-bind="controlBind"
            :label-id="labelId"
            :columns="2"
            searchable
            bulk-toggleable
            :options="[
              { label: 'SSR 预渲染', value: 'ssr' },
              { label: '双语国际化', value: 'i18n' },
              { label: '操作审计日志', value: 'audit' },
              { label: 'Webhook 推送', value: 'webhook' },
            ]"
          />
        </template>
      </FormField>

      <FormField name="isFeatured" label="首页精选推荐 (Switch)">
        <template #default="{ id, value, setValue, disabled }">
          <div class="flex items-center gap-2.5 py-1">
            <Switch
              :id="id"
              :model-value="Boolean(value)"
              :disabled="disabled"
              @update:model-value="(next) => setValue(Boolean(next))"
            />
            <span class="text-sm leading-none">启用首页 Banner 推荐位展示</span>
          </div>
        </template>
      </FormField>

      <FormField name="agreePolicy" label="合规确认 (Checkbox)">
        <template #default="{ id, value, setValue, disabled }">
          <div class="flex items-center gap-2.5 py-1">
            <Checkbox
              :id="id"
              :model-value="Boolean(value)"
              :disabled="disabled"
              @update:model-value="(next) => setValue(Boolean(next))"
            />
            <span class="text-sm leading-none">已核验商品资质与售后承诺条款</span>
          </div>
        </template>
      </FormField>
    </SectionCard>
  </div>
</template>
