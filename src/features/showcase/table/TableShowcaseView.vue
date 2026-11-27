<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { RotateCcw } from '@lucide/vue'
import PageHeader from '@/components/PageHeader.vue'
import { notify } from '@/components/notification'
import { DataTableRoot, useResourceTable, type FiltersLayout } from '@/components/table'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import {
  deleteShowcaseService,
  fetchShowcaseServices,
  patchShowcaseService,
  resetShowcaseServices,
} from '../api'
import type { ShowcaseServicePatch, ShowcaseServiceRow } from '../types'
import {
  buildFullShowcaseColumns,
  buildShowcaseExportColumns,
  buildShowcaseFilters,
  buildShowcaseGridConfig,
  buildShowcaseGroupingOptions,
  buildShowcaseTabs,
  buildVariantShowcaseColumns,
  createShowcaseBulkActions,
} from './data'

const activeTab = shallowRef<'full' | 'variants'>('full')
const filtersLayout = shallowRef<FiltersLayout>('above-content')

const fullColumns = computed(() =>
  buildFullShowcaseColumns({
    onPatchRow: patchRow,
    onDeleteRow: deleteRow,
  }),
)

const variantColumns = buildVariantShowcaseColumns()

const tableConfig = {
  tabs: buildShowcaseTabs(),
  filters: buildShowcaseFilters(),
  grouping: buildShowcaseGroupingOptions(),
  grid: buildShowcaseGridConfig(),
  exportColumns: buildShowcaseExportColumns(),
}

const fullTable = useResourceTable<ShowcaseServiceRow>({
  resource: 'showcase-table-full',
  columns: fullColumns,
  fetcher: fetchShowcaseServices,
  syncUrl: false,
  defaultDeferFilters: false,
  initialPinning: {
    start: ['select', 'name'],
    end: ['actions'],
  },
})

const variantsTable = useResourceTable<ShowcaseServiceRow>({
  resource: 'showcase-table-variants',
  columns: variantColumns,
  fetcher: fetchShowcaseServices,
  syncUrl: false,
  enableRowSelection: false,
})

async function refetchAll() {
  await Promise.all([fullTable.query.refetch(), variantsTable.query.refetch()])
}

async function patchRow(id: string, patch: Partial<ShowcaseServiceRow>) {
  try {
    await patchShowcaseService(id, patch as ShowcaseServicePatch)
    await refetchAll()
  } catch (error) {
    notify.error(error instanceof Error ? error.message : '更新失败，请稍后重试')
  }
}

async function deleteRow(id: string) {
  try {
    await deleteShowcaseService(id)
    notify.info('已从演练数据集中移除该条记录')
    await refetchAll()
  } catch (error) {
    notify.error(error instanceof Error ? error.message : '删除失败，请稍后重试')
  }
}

const bulkActions = computed(() =>
  createShowcaseBulkActions(
    async (ids, patch) => {
      try {
        await Promise.all(ids.map((id) => patchShowcaseService(id, patch as ShowcaseServicePatch)))
        await refetchAll()
      } catch (error) {
        notify.error(error instanceof Error ? error.message : '批量更新失败，请稍后重试')
      }
    },
    async (ids) => {
      try {
        await Promise.all(ids.map((id) => deleteShowcaseService(id)))
        await refetchAll()
      } catch (error) {
        notify.error(error instanceof Error ? error.message : '批量删除失败，请稍后重试')
      }
    },
  ),
)

function handleTabChange(val: unknown) {
  if (val === 'full' || val === 'variants') {
    activeTab.value = val
  }
}

function handleLayoutChange(val: unknown) {
  if (
    val === 'dropdown' ||
    val === 'above-content' ||
    val === 'above-content-collapsible' ||
    val === 'modal'
  ) {
    filtersLayout.value = val
  }
}

async function handleReset() {
  try {
    await resetShowcaseServices()
    await refetchAll()
    notify.info('已恢复初始演示数据')
  } catch (error) {
    notify.error(error instanceof Error ? error.message : '恢复演示数据失败，请稍后重试')
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="数据表格 Showcase"
      description="展示全量 20 个列构造器、多模式筛选器、行内编辑、列固定、网格视图、汇总行与 CSV 导出（数据来自 MSW + faker 服务端）"
    >
      <template #actions>
        <Button type="button" variant="outline" size="sm" @click="handleReset">
          <RotateCcw data-icon="inline-start" />
          重置演示状态
        </Button>
      </template>
    </PageHeader>

    <Tabs
      :model-value="activeTab"
      class="flex flex-col gap-6"
      @update:model-value="handleTabChange"
    >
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
            <ToggleGroupItem value="above-content">上方展开</ToggleGroupItem>
            <ToggleGroupItem value="above-content-collapsible">可折叠</ToggleGroupItem>
            <ToggleGroupItem value="dropdown">下拉面板</ToggleGroupItem>
            <ToggleGroupItem value="modal">弹窗</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      <TabsContent value="full" class="mt-0">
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
          :export-columns="tableConfig.exportColumns"
          export-filename="showcase-services"
        />
      </TabsContent>

      <TabsContent value="variants" class="mt-0">
        <DataTableRoot
          v-if="activeTab === 'variants'"
          :list="variantsTable"
          search-placeholder="筛选变体矩阵记录..."
        />
      </TabsContent>
    </Tabs>
  </div>
</template>
