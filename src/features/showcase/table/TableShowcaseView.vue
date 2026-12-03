<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { RotateCcw } from '@lucide/vue'
import PageHeader from '@/components/PageHeader.vue'
import { notify } from '@/components/notification'
import { DataTableRoot, useResourceTable, type FiltersLayout } from '@/components/table'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { extractErrorMessage } from '@/lib/api-error'
import { deleteShowcaseService, fetchShowcaseServices, patchShowcaseService, resetShowcaseServices } from '../api'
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

const activeTab = shallowRef<'full' | 'variants'>('full')
const filtersLayout = shallowRef<FiltersLayout>('above-content')
const { copyText } = useCopyWithToast()

const fullColumns = computed(() =>
  buildFullShowcaseColumns({
    onPatchRow: patchRow,
    onDeleteRow: deleteRow,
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
  syncUrl: false,
  defaultDeferFilters: false,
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

async function patchRow(id: string, patch: ShowcaseServicePatch) {
  try {
    await patchShowcaseService(id, patch)
    await refetchAll()
  } catch (error) {
    notify.error(extractErrorMessage(error, '更新失败，请稍后重试'))
  }
}

async function deleteRow(id: string) {
  try {
    await deleteShowcaseService(id)
    fullTable.pruneSelection([id])
    notify.info('已从演练数据集中移除该条记录')
    await refetchAll()
  } catch (error) {
    notify.error(extractErrorMessage(error, '删除失败，请稍后重试'))
  }
}

const bulkActions = computed(() =>
  createShowcaseBulkActions(
    async (ids, patch) => {
      const results = await Promise.allSettled(ids.map((id) => patchShowcaseService(id, patch)))
      const failedCount = results.filter((r) => r.status === 'rejected').length
      const succeededCount = results.length - failedCount
      if (succeededCount > 0) {
        await refetchAll()
      }
      if (failedCount > 0) {
        const msg =
          succeededCount > 0 ? `已启用 ${succeededCount} 项，${failedCount} 项更新失败` : '批量更新失败，请稍后重试'
        notify.error(msg)
        throw new Error(msg)
      }
    },
    async (ids) => {
      const results = await Promise.allSettled(ids.map((id) => deleteShowcaseService(id)))
      const succeededIds = ids.filter((_, idx) => results[idx]?.status === 'fulfilled')
      const failedCount = results.length - succeededIds.length
      if (succeededIds.length > 0) {
        fullTable.pruneSelection(succeededIds)
        await refetchAll()
      }
      if (failedCount > 0) {
        const msg =
          succeededIds.length > 0
            ? `已移出 ${succeededIds.length} 条，${failedCount} 条删除失败`
            : '批量删除失败，请稍后重试'
        notify.error(msg)
        throw new Error(msg)
      }
      fullTable.clearSelection()
    },
  ),
)

function handleTabChange(val: unknown) {
  if (val === 'full' || val === 'variants') {
    activeTab.value = val
  }
}

function handleLayoutChange(val: unknown) {
  if (val === 'dropdown' || val === 'above-content' || val === 'modal') {
    filtersLayout.value = val
  }
}

async function handleReset() {
  try {
    await resetShowcaseServices()
    fullTable.clearSelection()
    await refetchAll()
    notify.info('已恢复初始演示数据')
  } catch (error) {
    notify.error(extractErrorMessage(error, '恢复演示数据失败，请稍后重试'))
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <PageHeader
      title="数据表格 Showcase"
      description="展示全量 20 个列构造器、多模式筛选器、行内编辑、列固定、网格视图、汇总行与服务端 Excel/CSV 导出（数据来自 MSW + faker 服务端）"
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
          :server-export="{ resource: 'showcase/services', filename: 'showcase-services' }"
        />
      </TabsContent>

      <TabsContent value="variants" class="mt-0">
        <DataTableRoot v-if="activeTab === 'variants'" :list="variantsTable" search-placeholder="筛选变体矩阵记录..." />
      </TabsContent>
    </Tabs>
  </div>
</template>
