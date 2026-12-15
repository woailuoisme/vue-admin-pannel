<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { RotateCcw } from '@lucide/vue'
import { PageHeader } from '@/components/layout'
import { notify } from '@/components/notification'
import { DataTableRoot, useBulkActions, useResourceTable, type FiltersLayout } from '@/components/table'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { extractErrorMessage } from '@/lib/api-error'
import { createEnumSetter } from '@/lib/reactive'
import { deleteShowcaseService, fetchShowcaseServices, patchShowcaseService, resetShowcaseServices } from '../api'
import { showcaseKeys } from '../keys'
import type { ShowcaseServicePatch, ShowcaseServiceRow } from '../types'
import {
  buildFullShowcaseColumns,
  buildShowcaseFilters,
  buildShowcaseGridConfig,
  buildShowcaseGroupingOptions,
  buildShowcaseTabs,
  buildVariantShowcaseColumns,
  createShowcaseBulkActions,
} from './data'

const queryClient = useQueryClient()
const activeTab = shallowRef<'full' | 'variants'>('full')
const filtersLayout = shallowRef<FiltersLayout>('above-content')
const { copyText } = useCopyWithToast()

const fullColumns = computed(() =>
  buildFullShowcaseColumns({
    onPatchRow: (id, patch) => patchMutation.mutateAsync({ id, patch }).then(() => undefined),
    onDeleteRow: (id) => deleteMutation.mutateAsync(id),
    onCopyRow: (row) => void copyText(row.code, `已复制 ${row.code}`),
  }),
)

const variantColumns = buildVariantShowcaseColumns()

const tableConfig = {
  tabs: buildShowcaseTabs(),
  filters: buildShowcaseFilters(),
  grouping: buildShowcaseGroupingOptions(),
  grid: buildShowcaseGridConfig(),
}

const fullTable = useResourceTable<ShowcaseServiceRow>({
  resource: 'showcase-table-full',
  columns: fullColumns,
  fetcher: fetchShowcaseServices,
  buildListQueryKey: (params) => showcaseKeys.list(params),
  syncUrl: false,
  defaultDeferFilters: false,
})

const variantsTable = useResourceTable<ShowcaseServiceRow>({
  resource: 'showcase-table-variants',
  columns: variantColumns,
  fetcher: fetchShowcaseServices,
  buildListQueryKey: (params) => showcaseKeys.list(params),
  syncUrl: false,
  enableRowSelection: false,
})

async function invalidateShowcaseTables() {
  await queryClient.invalidateQueries({ queryKey: [...showcaseKeys.all] })
}

const patchMutation = useMutation({
  mutationFn: ({ id, patch }: { id: string; patch: ShowcaseServicePatch }) => patchShowcaseService(id, patch),
  onSuccess: invalidateShowcaseTables,
  onError: (error) => {
    notify.error(extractErrorMessage(error, '更新失败，请稍后重试'))
  },
})

const deleteMutation = useMutation({
  mutationFn: (id: string) => deleteShowcaseService(id),
  onSuccess: async (_res, id) => {
    fullTable.pruneSelection([id])
    notify.info('已从演练数据集中移除该条记录')
    await invalidateShowcaseTables()
  },
  onError: (error) => {
    notify.error(extractErrorMessage(error, '删除失败，请稍后重试'))
  },
})

const resetMutation = useMutation({
  mutationFn: resetShowcaseServices,
  onSuccess: async () => {
    fullTable.clearSelection()
    await invalidateShowcaseTables()
    notify.info('已恢复初始演示数据')
  },
  onError: (error) => {
    notify.error(extractErrorMessage(error, '恢复演示数据失败，请稍后重试'))
  },
})

const bulk = useBulkActions({
  invalidate: invalidateShowcaseTables,
  onCompleted: (summary) => {
    if (summary.succeededIds.length > 0) {
      fullTable.pruneSelection(summary.succeededIds)
    }
  },
})

const bulkActions = createShowcaseBulkActions(
  async (ids, patch) => {
    await bulk.runBatch('enable', ids, (id) => patchShowcaseService(id, patch))
  },
  async (ids) => {
    await bulk.runBatch('delete', ids, deleteShowcaseService)
  },
)

const handleTabChange = createEnumSetter(['full', 'variants'], (val) => {
  activeTab.value = val
})

const handleLayoutChange = createEnumSetter<FiltersLayout>(['dropdown', 'above-content', 'modal'], (val) => {
  filtersLayout.value = val
})

function handleReset() {
  resetMutation.mutate()
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="数据表格 Showcase"
      description="展示全量 20 个列构造器、多模式筛选器、行内编辑、列固定、网格视图、汇总行与服务端 Excel (.xlsx) 导出（数据来自 MSW + faker 服务端）"
    >
      <template #actions>
        <Button type="button" variant="outline" size="sm" @click="handleReset">
          <RotateCcw data-icon="inline-start" />
          重置演示状态
        </Button>
      </template>
    </PageHeader>

    <Tabs :model-value="activeTab" class="flex flex-col gap-6" @update:model-value="handleTabChange">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <TabsList>
          <TabsTrigger value="full">全量功能实战表</TabsTrigger>
          <TabsTrigger value="variants">图片与列变体矩阵</TabsTrigger>
        </TabsList>

        <div v-if="activeTab === 'full'" class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-medium text-muted-foreground">筛选布局:</span>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            :model-value="filtersLayout"
            @update:model-value="handleLayoutChange"
          >
            <ToggleGroupItem value="above-content">上方内联</ToggleGroupItem>
            <ToggleGroupItem value="dropdown">下拉面板</ToggleGroupItem>
            <ToggleGroupItem value="modal">弹窗</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <TabsContent value="full">
        <DataTableRoot
          v-if="activeTab === 'full'"
          :list="fullTable"
          search-placeholder="搜索编码、节点名称或负责人邮箱..."
          :tabs="tableConfig.tabs"
          :filters="tableConfig.filters"
          :filters-layout="filtersLayout"
          :grouping-options="tableConfig.grouping"
          :grid-config="tableConfig.grid"
          :bulk-actions="bulkActions"
          :bulk-pending="bulk.isRunning.value"
          :bulk-progress="bulk.progress.value"
          :server-export="{ resource: 'showcase/services', filename: 'showcase-services' }"
        />
      </TabsContent>

      <TabsContent value="variants">
        <DataTableRoot v-if="activeTab === 'variants'" :list="variantsTable" search-placeholder="筛选变体矩阵记录..." />
      </TabsContent>
    </Tabs>
  </div>
</template>
