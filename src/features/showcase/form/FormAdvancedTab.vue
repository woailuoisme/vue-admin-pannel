<script setup lang="ts">
import { Box, Megaphone } from '@lucide/vue'
import { SectionCard } from '@/components/display'
import {
  CodeControl,
  FileUploadControl,
  FormBlocks,
  FormField,
  FormRepeater,
  KeyValueControl,
  NumberControl,
  RichEditorControl,
  SelectControl,
  TextareaAutosize,
  type FormBlockDef,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const contentBlockDefs: readonly FormBlockDef[] = [
  {
    type: 'hero',
    label: '头图横幅块',
    icon: Box,
    defaultData: () => ({ heading: '横幅标题', badge: 'HOT' }),
  },
  {
    type: 'notice',
    label: '提示横条块',
    icon: Megaphone,
    defaultData: () => ({ content: '默认公告提示内容' }),
  },
]
</script>

<template>
  <div class="flex flex-col gap-5">
    <SectionCard title="键值对与文件上传" :columns="2">
      <FormField name="metadataPairs" label="扩展元数据 (KeyValue)" omit-label-for>
        <template #default="{ controlBind }">
          <KeyValueControl v-bind="controlBind" key-label="属性名" value-label="属性值" reorderable />
        </template>
      </FormField>

      <FormField name="attachments" label="附件上传 (Uppy v6)" omit-label-for>
        <template #default="{ controlBind }">
          <FileUploadControl
            v-bind="controlBind"
            endpoint="/uploads"
            accept="image/*,.pdf,.docx"
            :max-size-kb="5120"
            multiple
            image-preview
            reorderable
            :max-files="4"
          />
        </template>
      </FormField>
    </SectionCard>

    <SectionCard title="Markdown、代码与富文本编辑器" :columns="1">
      <FormField name="markdownDoc" label="Markdown 文档编辑器 (Tiptap Markdown)" omit-label-for>
        <template #default="{ controlBind }">
          <RichEditorControl
            v-bind="controlBind"
            output-format="markdown"
            show-view-mode-toggle
            default-view-mode="split"
            upload-endpoint="/uploads"
            :max-length="2000"
          />
        </template>
      </FormField>

      <FormField name="webhookSnippet" label="JSON Webhook 模板 (CodeControl)">
        <template #default="{ controlBind }">
          <CodeControl v-bind="controlBind" language="json" line-numbers copyable />
        </template>
      </FormField>

      <FormField name="richContent" label="富文本编辑器 (Tiptap v3)" omit-label-for>
        <template #default="{ controlBind }">
          <RichEditorControl
            v-bind="controlBind"
            upload-endpoint="/uploads"
            enable-tables
            enable-bubble-menu
            enable-floating-menu
          />
        </template>
      </FormField>
    </SectionCard>

    <SectionCard title="Repeater、FormBlocks 多态区块与自定义插槽控件" :columns="1">
      <FormRepeater
        name="milestones"
        label="交付里程碑 (FormRepeater · 顶栏折叠拖拽)"
        :columns="3"
        reorderable
        collapsible
        cloneable
        :item-label="(idx, item) => `#${idx + 1} ${String(item.title || '未命名节点')}`"
        :default-item="() => ({ title: '新里程碑', owner: 'Team', hours: 4 })"
      >
        <template #item="{ fieldName }">
          <FormField :name="fieldName('title')" label="阶段名称" required>
            <template #default="{ ariaBind, value, setValue }">
              <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
            </template>
          </FormField>
          <FormField :name="fieldName('owner')" label="负责人">
            <template #default="{ ariaBind, value, setValue }">
              <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
            </template>
          </FormField>
          <FormField :name="fieldName('hours')" label="工时 (h)">
            <template #default="{ controlBind }">
              <NumberControl v-bind="controlBind" :min="1" />
            </template>
          </FormField>
        </template>
      </FormRepeater>

      <FormRepeater
        name="ingredients"
        label="规格配方清单 (FormRepeater · Compact 紧凑拖拽)"
        :columns="3"
        compact
        reorderable
        :default-item="() => ({ name: 'New Item', quantity: 1, unit: 'cup' })"
      >
        <template #item="{ fieldName }">
          <FormField :name="fieldName('name')" label="名称" required>
            <template #default="{ ariaBind, value, setValue }">
              <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
            </template>
          </FormField>
          <FormField :name="fieldName('quantity')" label="数量">
            <template #default="{ controlBind }">
              <NumberControl v-bind="controlBind" :min="1" />
            </template>
          </FormField>
          <FormField :name="fieldName('unit')" label="单位">
            <template #default="{ controlBind }">
              <SelectControl
                v-bind="controlBind"
                :options="[
                  { label: 'cup', value: 'cup' },
                  { label: 'gram', value: 'gram' },
                  { label: 'tbsp', value: 'tbsp' },
                ]"
              />
            </template>
          </FormField>
        </template>
      </FormRepeater>

      <FormBlocks
        name="contentBlocks"
        label="多态页面内容构建器 (FormBlocks)"
        :blocks="contentBlockDefs"
        :columns="2"
        reorderable
        collapsible
        cloneable
      >
        <template #block-hero="{ fieldName }">
          <FormField :name="fieldName('heading')" label="主标题">
            <template #default="{ ariaBind, value, setValue }">
              <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
            </template>
          </FormField>
          <FormField :name="fieldName('badge')" label="角标文本">
            <template #default="{ ariaBind, value, setValue }">
              <Input v-bind="ariaBind" :model-value="String(value ?? '')" @update:model-value="setValue" />
            </template>
          </FormField>
        </template>

        <template #block-notice="{ fieldName }">
          <FormField :name="fieldName('content')" label="公告内容" span="full">
            <template #default="{ controlBind }">
              <TextareaAutosize v-bind="controlBind" :rows="2" />
            </template>
          </FormField>
        </template>
      </FormBlocks>

      <FormField name="ratingScore" label="自定义评分器 (FormField Scoped Slot)" omit-label-for>
        <template #default="{ value, setValue, invalid, disabled }">
          <div class="flex flex-wrap items-center gap-2">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              :disabled="disabled"
              :model-value="Number(value ?? 0) > 0 ? String(value) : undefined"
              @update:model-value="
                (val) => {
                  const parsed = Number(val)
                  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 5) setValue(parsed)
                }
              "
            >
              <ToggleGroupItem v-for="star in [1, 2, 3, 4, 5]" :key="star" :value="String(star)">
                {{ star }} 星
              </ToggleGroupItem>
            </ToggleGroup>
            <Badge :variant="invalid ? 'destructive' : 'secondary'">{{ Number(value ?? 0) }} / 5</Badge>
          </div>
        </template>
      </FormField>
    </SectionCard>
  </div>
</template>
