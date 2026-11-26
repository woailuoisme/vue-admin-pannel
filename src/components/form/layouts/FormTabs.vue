<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from 'cn'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '../factories'
import type { FormTabsConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const props = defineProps<{
  config: FormTabsConfig
}>()

const activeTab = shallowRef(props.config.tabs[0]?.key ?? '')
const spanClass = computed(() => resolveSpanClass(props.config.columnSpan))
</script>

<template>
  <Tabs v-model="activeTab" :class="cn('col-span-full flex flex-col gap-4', spanClass)">
    <TabsList class="w-fit flex-wrap">
      <TabsTrigger v-for="tab in config.tabs" :key="tab.key" :value="tab.key">
        <span>{{ resolveLabel(tab.label) }}</span>
        <Badge v-if="tab.badge" variant="secondary" class="ml-1.5">
          {{ resolveLabel(tab.badge) }}
        </Badge>
      </TabsTrigger>
    </TabsList>

    <TabsContent
      v-for="tab in config.tabs"
      :key="tab.key"
      :value="tab.key"
      :class="cn('grid gap-4', resolveGridColumnsClass(tab.columns ?? 1))"
    >
      <SchemaNodeRenderer
        v-for="(child, idx) in tab.children"
        :key="child.key ?? idx"
        :node="child"
      />
    </TabsContent>
  </Tabs>
</template>
