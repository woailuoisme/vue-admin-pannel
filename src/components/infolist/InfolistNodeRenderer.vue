<script setup lang="ts">
import { computed, getCurrentInstance, h } from 'vue'
import {
  isSchemaNodeVisible,
  provideSchemaActionContext,
  provideSchemaNodeRenderer,
  RenderVNode,
  SchemaCallout,
  SchemaFieldset,
  SchemaFlex,
  SchemaGrid,
  SchemaSection,
  SchemaTabs,
} from '@/components/schema'
import { resolveSpanClass } from '@/lib/layout-grid'
import { resolvePathValue } from '@/lib/path'
import { cn } from 'cn'
import CodeEntryView from './entries/CodeEntryView.vue'
import InfolistEntryShell from './entries/InfolistEntryShell.vue'
import KeyValueEntryView from './entries/KeyValueEntryView.vue'
import PresentedEntryView from './entries/PresentedEntryView.vue'
import RepeatableEntryView from './entries/RepeatableEntryView.vue'
import { isInfolistEntryNode, type InfolistEntryConfig, type InfolistNode } from './types'
import { resolveEntryShellProps } from './utils'

const {
  node,
  record,
  hideLabel = false,
} = defineProps<{
  node: InfolistNode
  record: object
  hideLabel?: boolean
}>()

const recordObj = computed(() => record as Record<string, unknown>)

const Self = getCurrentInstance()?.type

provideSchemaNodeRenderer(
  (child) =>
    Self
      ? h(Self, {
          node: child as InfolistNode,
          record,
          hideLabel: false,
        })
      : null,
  { defaultColumns: 2 },
)
provideSchemaActionContext(() => recordObj.value)

const isVisible = computed(() => isSchemaNodeVisible(node, recordObj.value, 'view'))
const spanClass = computed(() => resolveSpanClass(node.columnSpan))

function getEntryValue(entry: InfolistEntryConfig): unknown {
  if (entry.getState) {
    return entry.getState(recordObj.value)
  }
  return resolvePathValue(recordObj.value, entry.name)
}
</script>

<template>
  <template v-if="isVisible">
    <SchemaGrid v-if="node.kind === 'grid'" :config="node" />
    <SchemaSection v-else-if="node.kind === 'section'" :config="node" />
    <SchemaFieldset v-else-if="node.kind === 'fieldset'" :config="node" />
    <SchemaFlex v-else-if="node.kind === 'flex'" :config="node" />
    <SchemaCallout v-else-if="node.kind === 'callout'" :config="node" />
    <SchemaTabs v-else-if="node.kind === 'tabs'" :config="node" />

    <div v-else-if="isInfolistEntryNode(node)" :class="cn('min-w-0', spanClass)">
      <InfolistEntryShell
        v-if="node.kind === 'custom'"
        v-bind="resolveEntryShellProps(node, recordObj, getEntryValue(node), hideLabel)"
      >
        <RenderVNode :vnode="() => node.render(recordObj, getEntryValue(node))" />
      </InfolistEntryShell>
      <CodeEntryView
        v-else-if="node.kind === 'code'"
        :config="node"
        :value="getEntryValue(node)"
        :record="recordObj"
        :hide-label="hideLabel"
      />
      <KeyValueEntryView
        v-else-if="node.kind === 'key-value'"
        :config="node"
        :value="getEntryValue(node)"
        :record="recordObj"
        :hide-label="hideLabel"
      />
      <RepeatableEntryView
        v-else-if="node.kind === 'repeatable'"
        :config="node"
        :value="getEntryValue(node)"
        :record="recordObj"
        :hide-label="hideLabel"
      />
      <PresentedEntryView
        v-else
        :config="node"
        :value="getEntryValue(node)"
        :record="recordObj"
        :hide-label="hideLabel"
      />
    </div>
  </template>
</template>
