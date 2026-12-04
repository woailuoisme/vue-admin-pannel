<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { PageHeader } from '@/components/layout'
import { Infolist } from '@/components/infolist'
import { Field, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { createEnumSetter } from '@/lib/reactive'
import { fetchShowcaseOrder } from '../api'
import { showcaseKeys } from '../keys'
import type { ShowcasePreset } from '../types'
import { buildInfolistShowcaseSchema } from './schema'

const preset = shallowRef<ShowcasePreset>('active')
const columns = shallowRef<1 | 2 | 3>(1)
const loadingToggle = shallowRef(false)

const schema = buildInfolistShowcaseSchema()

const { data, isPending, error, refetch } = useQuery({
  queryKey: computed(() => showcaseKeys.order(preset.value)),
  queryFn: ({ signal }) => fetchShowcaseOrder(preset.value, signal),
})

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
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="详情列表 Showcase"
      description="全面展示 8 种信息展示条目、卡片/表格重复列表、可折叠区块与多标签布局（记录来自 MSW + faker 服务端）"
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

    <Infolist
      :schema="schema"
      :record="currentRecord"
      :columns="columns"
      :loading="loading"
      :error="error"
      @retry="refetch"
    />
  </div>
</template>
