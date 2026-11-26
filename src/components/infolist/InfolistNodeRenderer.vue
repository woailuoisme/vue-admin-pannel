<script setup lang="ts">
import { computed, defineComponent, shallowRef, type PropType } from 'vue'
import { ChevronDown } from '@lucide/vue'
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
import RepeatableEntryView from './entries/RepeatableEntryView.vue'
import TextEntryView from './entries/TextEntryView.vue'
import {
  resolveInfoGridClass,
  resolveInfoSpanClass,
  resolveInfoText,
  resolvePathValue,
} from './factories'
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

const props = withDefaults(
  defineProps<{
    node: InfolistNode
    record: Record<string, unknown>
    hideLabel?: boolean
  }>(),
  {
    hideLabel: false,
  },
)

const isHidden = computed(() =>
  typeof props.node.hidden === 'function'
    ? props.node.hidden(props.record)
    : Boolean(props.node.hidden),
)
const spanClass = computed(() => resolveInfoSpanClass(props.node.columnSpan))
const sectionOpen = shallowRef(
  props.node.kind === 'section' ? (props.node.defaultOpen ?? true) : true,
)
const activeTab = shallowRef(props.node.kind === 'tabs' ? (props.node.tabs[0]?.key ?? '') : '')

function getEntryValue(entry: InfolistEntryConfig): unknown {
  if (entry.getState) {
    return entry.getState(props.record)
  }
  return resolvePathValue(props.record, entry.name)
}
</script>

<template>
  <template v-if="!isHidden">
    <div
      v-if="node.kind === 'grid'"
      :class="cn('col-span-full grid gap-4', resolveInfoGridClass(node.columns ?? 2), spanClass)"
    >
      <InfolistNodeRenderer
        v-for="(child, idx) in node.children"
        :key="child.key ?? idx"
        :node="child"
        :record="record"
      />
    </div>

    <Card v-else-if="node.kind === 'section'" :class="cn('col-span-full', spanClass)">
      <Collapsible v-if="node.collapsible" v-model:open="sectionOpen">
        <CardHeader class="flex flex-row items-center justify-between gap-2">
          <div class="flex flex-col gap-1">
            <CardTitle v-if="node.heading" class="text-base">
              {{ resolveInfoText(node.heading) }}
            </CardTitle>
            <CardDescription v-if="node.description">
              {{ resolveInfoText(node.description) }}
            </CardDescription>
          </div>
          <CollapsibleTrigger as-child>
            <Button type="button" variant="ghost" size="icon-sm">
              <ChevronDown class="transition-transform" :class="{ '-rotate-90': !sectionOpen }" />
            </Button>
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent :class="cn('grid gap-4', resolveInfoGridClass(node.columns ?? 2))">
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
        <CardHeader v-if="node.heading || node.description">
          <CardTitle v-if="node.heading" class="text-base">
            {{ resolveInfoText(node.heading) }}
          </CardTitle>
          <CardDescription v-if="node.description">
            {{ resolveInfoText(node.description) }}
          </CardDescription>
        </CardHeader>
        <CardContent :class="cn('grid gap-4', resolveInfoGridClass(node.columns ?? 2))">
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
      :class="cn('col-span-full flex flex-col gap-4', spanClass)"
    >
      <TabsList class="w-fit">
        <TabsTrigger v-for="tab in node.tabs" :key="tab.key" :value="tab.key">
          {{ resolveInfoText(tab.label) }}
        </TabsTrigger>
      </TabsList>
      <TabsContent
        v-for="tab in node.tabs"
        :key="tab.key"
        :value="tab.key"
        :class="cn('grid gap-4', resolveInfoGridClass(tab.columns ?? 2))"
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
      <TextEntryView
        v-if="node.kind === 'text'"
        :config="node"
        :value="getEntryValue(node)"
        :record="record"
        :hide-label="hideLabel"
      />
      <IconEntryView
        v-else-if="node.kind === 'icon'"
        :config="node"
        :value="getEntryValue(node)"
        :record="record"
        :hide-label="hideLabel"
      />
      <ImageEntryView
        v-else-if="node.kind === 'image'"
        :config="node"
        :value="getEntryValue(node)"
        :record="record"
        :hide-label="hideLabel"
      />
      <ColorEntryView
        v-else-if="node.kind === 'color'"
        :config="node"
        :value="getEntryValue(node)"
        :hide-label="hideLabel"
      />
      <CodeEntryView
        v-else-if="node.kind === 'code'"
        :config="node"
        :value="getEntryValue(node)"
        :hide-label="hideLabel"
      />
      <KeyValueEntryView
        v-else-if="node.kind === 'key-value'"
        :config="node"
        :value="getEntryValue(node)"
        :hide-label="hideLabel"
      />
      <RepeatableEntryView
        v-else-if="node.kind === 'repeatable'"
        :config="node"
        :value="getEntryValue(node)"
        :hide-label="hideLabel"
      />
      <InfolistEntryShell
        v-else-if="node.kind === 'custom'"
        :label="resolveInfoText(node.label)"
        :hint="resolveInfoText(node.hint)"
        :align="node.align"
        :hide-label="hideLabel"
      >
        <RenderCustomEntry :config="node" :record="record" :value="getEntryValue(node)" />
      </InfolistEntryShell>
    </div>
  </template>
</template>
