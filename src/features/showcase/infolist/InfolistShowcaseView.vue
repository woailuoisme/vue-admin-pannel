<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { CheckCircle2, FileText, Layers, ShieldAlert } from '@lucide/vue'
import {
  ColorSwatch,
  ImageThumb,
  presentImageValue,
  presentLinkValue,
  RenderVNode,
  SectionCard,
  TagList,
} from '@/components/display'
import { ErrorAlert } from '@/components/feedback'
import {
  AsyncDetailCodeBlock,
  DetailItem,
  DetailKeyValue,
  DetailList,
  DetailRepeatable,
  type DetailRepeatableColumn,
} from '@/components/infolist'
import { PageHeader } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import { Progress } from '@/components/ui/progress'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatUtcDateTime } from '@/lib/date'
import { formatCurrencyCents } from '@/lib/format'
import { createEnumSetter } from '@/lib/reactive'
import { fetchShowcaseOrder, showcaseQueries } from '../api'
import type { ShowcaseOrderLineItem, ShowcasePreset } from '../types'
import { currentLocale } from '@/locales'

const preset = shallowRef<ShowcasePreset>('active')
const columns = shallowRef<1 | 2 | 3>(1)
const loadingToggle = shallowRef(false)
const activeSubTab = shallowRef('table')

const { data, isPending, error, refetch } = useQuery(showcaseQueries.order(preset))

const currentRecord = computed(() => data.value ?? null)
const loading = computed(() => isPending.value || loadingToggle.value)

const handlePresetChange = createEnumSetter<ShowcasePreset>(['active', 'archived'], (val) => {
  preset.value = val
})

function handleColumnsChange(val: unknown) {
  const num = Number(val)
  if (num === 1 || num === 2 || num === 3) {
    columns.value = num
  }
}

const lineTableColumns: readonly DetailRepeatableColumn<ShowcaseOrderLineItem>[] = [
  { key: 'sku', label: 'SKU' },
  { key: 'title', label: '商品标题' },
  { key: 'qty', label: '数量', align: 'end', format: (item) => `× ${item.qty}` },
  {
    key: 'subtotalCents',
    label: '小计',
    align: 'end',
    format: (item) => formatCurrencyCents(item.subtotalCents, currentLocale.value),
  },
]
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="详情列表 Showcase"
      description="全面展示声明式信息条目、卡片/表格重复列表、可折叠区块与多标签布局（记录来自 MSW + faker 服务端）"
    >
      <template #actions>
        <div class="flex flex-wrap items-center gap-3">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            :model-value="preset"
            @update:model-value="handlePresetChange"
          >
            <ToggleGroupItem value="active">发布中订单实例</ToggleGroupItem>
            <ToggleGroupItem value="archived">已归档审计快照</ToggleGroupItem>
          </ToggleGroup>

          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            :model-value="String(columns)"
            @update:model-value="handleColumnsChange"
          >
            <ToggleGroupItem value="1">1 Col</ToggleGroupItem>
            <ToggleGroupItem value="2">2 Cols</ToggleGroupItem>
            <ToggleGroupItem value="3">3 Cols</ToggleGroupItem>
          </ToggleGroup>

          <Field orientation="horizontal" class="w-auto gap-2">
            <Switch
              id="showcase-infolist-loading"
              :model-value="loadingToggle"
              @update:model-value="loadingToggle = Boolean($event)"
            />
            <FieldLabel for="showcase-infolist-loading" class="cursor-pointer text-sm"> 模拟加载骨架 </FieldLabel>
          </Field>
        </div>
      </template>
    </PageHeader>

    <ErrorAlert v-if="error" :error="error" @retry="refetch" />

    <DetailList v-else :columns="columns" :loading="loading" :skeleton-count="6">
      <template v-if="currentRecord">
        <SectionCard
          title="订单概览与核心属性"
          description="组合展示 mono / copyable / Badge / 货币 / UTC 时间 / ColorSwatch / TagList / Progress"
          :icon="FileText"
          :columns="{ default: 1, sm: 2, lg: 3 }"
        >
          <DetailItem label="订单编号" :value="currentRecord.orderNo" mono copyable />
          <DetailItem label="发布状态" :value="currentRecord.status">
            <Badge :variant="currentRecord.status === 'published' ? 'default' : 'secondary'">
              {{ currentRecord.status === 'published' ? '发布中' : '已归档' }}
            </Badge>
          </DetailItem>
          <DetailItem label="合规验真" :value="currentRecord.verified">
            <Badge :variant="currentRecord.verified ? 'outline' : 'secondary'" class="gap-1">
              <CheckCircle2 v-if="currentRecord.verified" class="size-3.5 text-primary" />
              <ShieldAlert v-else class="size-3.5 text-muted-foreground" />
              {{ currentRecord.verified ? '已核验' : '待核验' }}
            </Badge>
          </DetailItem>
          <DetailItem label="订单金额" :value="formatCurrencyCents(currentRecord.amountCents, currentLocale)" numeric />
          <DetailItem label="创建时间" :value="formatUtcDateTime(currentRecord.createdAt, currentLocale)" />
          <DetailItem label="主题品牌色" :value="currentRecord.brandColor">
            <ColorSwatch :color="currentRecord.brandColor" show-label />
          </DetailItem>
          <DetailItem label="门户地址" :value="currentRecord.portalUrl">
            <RenderVNode :vnode="presentLinkValue(currentRecord.portalUrl, { external: true }).node" />
          </DetailItem>
          <DetailItem label="特性标签" :value="currentRecord.tags">
            <TagList :items="currentRecord.tags" :limit="3" />
          </DetailItem>
          <DetailItem label="健康度评分" :value="currentRecord.healthScore">
            <div class="flex items-center gap-2">
              <Progress :model-value="currentRecord.healthScore" class="h-2 w-32" />
              <span class="text-xs font-medium tabular-nums">{{ currentRecord.healthScore }}%</span>
            </div>
          </DetailItem>
          <DetailItem label="摘要说明" :value="currentRecord.summary" span="full" />
        </SectionCard>

        <SectionCard
          title="媒体画廊、环境键值与载荷代码"
          description="展示 ImageThumb、stacked 图集、DetailKeyValue 与 AsyncDetailCodeBlock"
          :icon="Layers"
          collapsible
          :columns="{ default: 1, sm: 2 }"
        >
          <DetailItem label="主图封面">
            <ImageThumb :src="currentRecord.coverUrl" size="lg" shape="rounded" preview />
          </DetailItem>
          <DetailItem label="多图图集">
            <RenderVNode
              :vnode="
                presentImageValue(currentRecord.galleryUrls, {
                  layout: 'stacked',
                  circular: true,
                  limit: 3,
                  preview: true,
                }).node
              "
            />
          </DetailItem>
          <DetailKeyValue label="运行环境变量 (DetailKeyValue)" :record="currentRecord.environment" span="full" />
          <AsyncDetailCodeBlock
            label="Webhook JSON 载荷 (AsyncDetailCodeBlock)"
            :value="currentRecord.webhookPayload"
            language="json"
            line-numbers
            span="full"
          />
        </SectionCard>

        <Tabs v-model="activeSubTab" class="col-span-full flex flex-col gap-4">
          <TabsList class="w-fit">
            <TabsTrigger value="table">订单明细 · 表格布局</TabsTrigger>
            <TabsTrigger value="cards">订单明细 · 卡片布局</TabsTrigger>
          </TabsList>

          <TabsContent value="table">
            <DetailRepeatable
              :items="currentRecord.lineItems"
              label="订单明细（表格模式）"
              layout="table"
              :table-columns="lineTableColumns"
              span="full"
            />
          </TabsContent>

          <TabsContent value="cards">
            <DetailRepeatable
              :items="currentRecord.lineItems"
              label="订单明细（卡片模式）"
              layout="cards"
              :columns="2"
              span="full"
            >
              <template #item="{ item }">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-medium">{{ item.title }}</span>
                  <Badge variant="outline" class="font-mono">{{ item.sku }}</Badge>
                </div>
                <div class="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                  <span>数量 × {{ item.qty }}</span>
                  <span class="font-medium text-foreground">
                    {{ formatCurrencyCents(item.subtotalCents, currentLocale) }}
                  </span>
                </div>
              </template>
            </DetailRepeatable>
          </TabsContent>
        </Tabs>
      </template>
    </DetailList>
  </div>
</template>
