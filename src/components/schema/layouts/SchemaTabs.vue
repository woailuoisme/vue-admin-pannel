<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '@/lib/layout-grid'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from 'cn'
import { RenderSchemaNode, useSchemaDefaultColumns } from '../context'
import type { SchemaTabsConfig } from '../types'

const { config } = defineProps<{
  config: SchemaTabsConfig
}>()

const defaultColumns = useSchemaDefaultColumns(1)
const activeTab = shallowRef(config.tabs[0]?.key ?? '')
const spanClass = computed(() => resolveSpanClass(config.columnSpan))

watch(
  () => config.tabs.map((tab) => tab.key),
  (keys) => {
    if (keys.length > 0 && !keys.includes(activeTab.value)) {
      activeTab.value = keys[0]!
    }
  },
)

const resolvedTabs = computed(() =>
  config.tabs.map((tab) => ({
    key: tab.key,
    label: resolveLabel(tab.label),
    badge: resolveLabel(tab.badge),
    icon: tab.icon,
    gridClass: resolveGridColumnsClass(tab.columns ?? defaultColumns),
    children: tab.children,
  })),
)
</script>

<template>
  <Tabs v-model="activeTab" :class="cn('@container col-span-full flex flex-col gap-4', spanClass)">
    <TabsList class="w-fit flex-wrap">
      <TabsTrigger v-for="tab in resolvedTabs" :key="tab.key" :value="tab.key">
        <component :is="tab.icon" v-if="tab.icon" data-icon="inline-start" aria-hidden="true" />
        <span>{{ tab.label }}</span>
        <Badge v-if="tab.badge" variant="secondary">
          {{ tab.badge }}
        </Badge>
      </TabsTrigger>
    </TabsList>

    <TabsContent
      v-for="tab in resolvedTabs"
      :key="tab.key"
      :value="tab.key"
      :class="cn('grid gap-4', tab.gridClass)"
    >
      <RenderSchemaNode
        v-for="(child, idx) in tab.children"
        :key="child.key ?? idx"
        :node="child"
      />
    </TabsContent>
  </Tabs>
</template>
