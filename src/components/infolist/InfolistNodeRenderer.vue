<script setup lang="ts">
import { computed, defineComponent, shallowRef, watch, type Component, type PropType } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '@/lib/layout-grid'
import { resolvePathValue } from '@/lib/path'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from 'cn'
import CodeEntryView from './entries/CodeEntryView.vue'
import ColorEntryView from './entries/ColorEntryView.vue'
import IconEntryView from './entries/IconEntryView.vue'
import ImageEntryView from './entries/ImageEntryView.vue'
import InfolistEntryShell from './entries/InfolistEntryShell.vue'
import KeyValueEntryView from './entries/KeyValueEntryView.vue'
import ProgressEntryView from './entries/ProgressEntryView.vue'
import RatingEntryView from './entries/RatingEntryView.vue'
import RepeatableEntryView from './entries/RepeatableEntryView.vue'
import SparklineEntryView from './entries/SparklineEntryView.vue'
import TextEntryView from './entries/TextEntryView.vue'
import type { CustomEntryConfig, InfolistEntryConfig, InfolistNode } from './types'

const RenderCustomEntry = defineComponent({
  props: {
    config: {
      type: Object as PropType<CustomEntryConfig<Record<string, unknown>, unknown>>,
      required: true,
    },
    record: {
      type: Object as PropType<Record<string, unknown>>,
      required: true,
    },
    value: {
      type: null as unknown as PropType<unknown>,
      required: true,
    },
  },
  setup(p) {
    return () => p.config.render(p.record, p.value)
  },
})

const {
  node,
  record,
  hideLabel = false,
} = defineProps<{
  node: InfolistNode
  record: Record<string, unknown>
  hideLabel?: boolean
}>()

const isVisible = computed(() => {
  if (node.hidden !== undefined) {
    const h = typeof node.hidden === 'function' ? node.hidden(record) : Boolean(node.hidden)
    if (h) return false
  }
  if (node.visible !== undefined) {
    return typeof node.visible === 'function' ? node.visible(record) : Boolean(node.visible)
  }
  return true
})

const spanClass = computed(() => resolveSpanClass(node.columnSpan))
const sectionOpen = shallowRef(node.kind === 'section' ? (node.defaultOpen ?? true) : true)
const activeTab = shallowRef(node.kind === 'tabs' ? (node.tabs[0]?.key ?? '') : '')

watch(
  () => (node.kind === 'section' ? node.defaultOpen : undefined),
  (next) => {
    if (next !== undefined) {
      sectionOpen.value = next
    }
  },
)

watch(
  () => (node.kind === 'tabs' ? node.tabs.map((tab) => tab.key) : []),
  (keys) => {
    if (keys.length > 0 && !keys.includes(activeTab.value)) {
      activeTab.value = keys[0]!
    }
  },
)

const ENTRY_VIEWS: Partial<Record<InfolistEntryConfig['kind'], Component>> = {
  text: TextEntryView,
  icon: IconEntryView,
  image: ImageEntryView,
  color: ColorEntryView,
  code: CodeEntryView,
  'key-value': KeyValueEntryView,
  progress: ProgressEntryView,
  rating: RatingEntryView,
  sparkline: SparklineEntryView,
  repeatable: RepeatableEntryView,
}

const activeEntryView = computed(() =>
  node.kind !== 'grid' && node.kind !== 'section' && node.kind !== 'tabs'
    ? ENTRY_VIEWS[node.kind]
    : undefined,
)

const sectionHeading = computed(() => (node.kind === 'section' ? resolveLabel(node.heading) : ''))
const sectionDesc = computed(() => (node.kind === 'section' ? resolveLabel(node.description) : ''))
const sectionGridClass = computed(() =>
  node.kind === 'section' ? resolveGridColumnsClass(node.columns ?? 2) : '',
)
const gridClass = computed(() =>
  node.kind === 'grid' ? resolveGridColumnsClass(node.columns ?? 2) : '',
)
const resolvedTabs = computed(() => {
  if (node.kind !== 'tabs') return []
  return node.tabs.map((tab) => ({
    key: tab.key,
    label: resolveLabel(tab.label),
    badge: resolveLabel(tab.badge),
    icon: tab.icon,
    gridClass: resolveGridColumnsClass(tab.columns ?? 2),
    children: tab.children,
  }))
})

function getEntryValue(entry: InfolistEntryConfig): unknown {
  if (entry.getState) {
    return entry.getState(record)
  }
  return resolvePathValue(record, entry.name)
}
</script>

<template>
  <template v-if="isVisible">
    <div v-if="node.kind === 'grid'" :class="cn('@container col-span-full', spanClass)">
      <div :class="cn('grid gap-4', gridClass)">
        <InfolistNodeRenderer
          v-for="(child, idx) in node.children"
          :key="child.key ?? idx"
          :node="child"
          :record="record"
        />
      </div>
    </div>

    <Card
      v-else-if="node.kind === 'section'"
      :class="cn('@container col-span-full', spanClass, node.compact && 'gap-3 py-4')"
    >
      <Collapsible v-if="node.collapsible" v-model:open="sectionOpen">
        <CardHeader
          :class="cn('flex flex-row items-center justify-between gap-2', node.compact && 'px-4')"
        >
          <div class="flex min-w-0 items-start gap-2.5">
            <component
              :is="node.icon"
              v-if="node.icon"
              class="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div class="flex min-w-0 flex-col gap-1">
              <CardTitle v-if="sectionHeading" class="text-base">{{ sectionHeading }}</CardTitle>
              <CardDescription v-if="sectionDesc">{{ sectionDesc }}</CardDescription>
            </div>
          </div>
          <CollapsibleTrigger as-child>
            <Button type="button" variant="ghost" size="icon-sm">
              <ChevronDown class="transition-transform" :class="{ '-rotate-90': !sectionOpen }" />
            </Button>
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent :class="cn('grid gap-4', node.compact && 'gap-3 px-4', sectionGridClass)">
            <InfolistNodeRenderer
              v-for="(child, idx) in node.children"
              :key="child.key ?? idx"
              :node="child"
              :record="record"
            />
          </CardContent>
        </CollapsibleContent>
      </Collapsible>

      <template v-else>
        <CardHeader
          v-if="sectionHeading || sectionDesc || node.icon"
          :class="cn(node.compact && 'px-4')"
        >
          <div class="flex items-start gap-2.5">
            <component
              :is="node.icon"
              v-if="node.icon"
              class="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <div class="flex min-w-0 flex-col gap-1">
              <CardTitle v-if="sectionHeading" class="text-base">{{ sectionHeading }}</CardTitle>
              <CardDescription v-if="sectionDesc">{{ sectionDesc }}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent :class="cn('grid gap-4', node.compact && 'gap-3 px-4', sectionGridClass)">
          <InfolistNodeRenderer
            v-for="(child, idx) in node.children"
            :key="child.key ?? idx"
            :node="child"
            :record="record"
          />
        </CardContent>
      </template>
    </Card>

    <Tabs
      v-else-if="node.kind === 'tabs'"
      v-model="activeTab"
      :class="cn('@container col-span-full flex flex-col gap-4', spanClass)"
    >
      <TabsList class="w-fit flex-wrap">
        <TabsTrigger v-for="tab in resolvedTabs" :key="tab.key" :value="tab.key">
          <component :is="tab.icon" v-if="tab.icon" data-icon="inline-start" aria-hidden="true" />
          <span>{{ tab.label }}</span>
          <Badge v-if="tab.badge" variant="secondary">{{ tab.badge }}</Badge>
        </TabsTrigger>
      </TabsList>
      <TabsContent
        v-for="tab in resolvedTabs"
        :key="tab.key"
        :value="tab.key"
        :class="cn('grid gap-4', tab.gridClass)"
      >
        <InfolistNodeRenderer
          v-for="(child, idx) in tab.children"
          :key="child.key ?? idx"
          :node="child"
          :record="record"
        />
      </TabsContent>
    </Tabs>

    <div v-else :class="cn('min-w-0', spanClass)">
      <InfolistEntryShell
        v-if="node.kind === 'custom'"
        :label="resolveLabel(node.label)"
        :hint="resolveLabel(node.hint)"
        :description="
          typeof node.description === 'function' ? node.description(record) : node.description
        "
        :tooltip="
          typeof node.tooltip === 'function'
            ? node.tooltip(getEntryValue(node), record)
            : node.tooltip
        "
        :align="node.align"
        :hide-label="hideLabel"
        :action="node.action"
        :record="record"
      >
        <RenderCustomEntry :config="node" :record="record" :value="getEntryValue(node)" />
      </InfolistEntryShell>
      <component
        :is="activeEntryView"
        v-else-if="activeEntryView"
        :config="node"
        :value="getEntryValue(node)"
        :record="record"
        :hide-label="hideLabel"
      />
    </div>
  </template>
</template>
