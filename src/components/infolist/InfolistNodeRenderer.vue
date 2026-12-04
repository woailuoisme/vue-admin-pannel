<script setup lang="ts">
import { computed } from 'vue'
import { isSchemaLayoutNode, isSchemaNodeVisible, RenderVNode, SchemaLayoutNodeRenderer } from '@/components/schema'
import { resolveSpanClass } from '@/lib/layout-grid'
import { resolvePathValue } from '@/lib/path'
import { cn } from 'cn'
import { CodeEntryView } from './entries/async-entries'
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
const isVisible = computed(() => isSchemaNodeVisible(node, recordObj.value, 'view'))
const spanClass = computed(() => resolveSpanClass(node.columnSpan))
const entryNode = computed<InfolistEntryConfig | null>(() => (isInfolistEntryNode(node) ? node : null))

const entryValue = computed(() => {
  const entry = entryNode.value
  if (!entry) return undefined
  if (entry.getState) {
    return entry.getState(recordObj.value)
  }
  return resolvePathValue(recordObj.value, entry.name)
})

const customShellProps = computed(() => {
  const entry = entryNode.value
  if (!entry || entry.kind !== 'custom') return undefined
  return resolveEntryShellProps(entry, recordObj.value, entryValue.value, hideLabel)
})

function renderCustomNode() {
  const entry = entryNode.value
  if (!entry || entry.kind !== 'custom') return null
  return entry.render(recordObj.value, entryValue.value)
}
</script>

<template>
  <template v-if="isVisible">
    <SchemaLayoutNodeRenderer v-if="isSchemaLayoutNode(node)" :node="node" />

    <div v-else-if="entryNode" :class="cn('min-w-0', spanClass)">
      <InfolistEntryShell v-if="entryNode.kind === 'custom'" v-bind="customShellProps">
        <RenderVNode :vnode="renderCustomNode" />
      </InfolistEntryShell>
      <CodeEntryView
        v-else-if="entryNode.kind === 'code'"
        :config="entryNode"
        :value="entryValue"
        :record="recordObj"
        :hide-label="hideLabel"
      />
      <KeyValueEntryView
        v-else-if="entryNode.kind === 'key-value'"
        :config="entryNode"
        :value="entryValue"
        :record="recordObj"
        :hide-label="hideLabel"
      />
      <RepeatableEntryView
        v-else-if="entryNode.kind === 'repeatable'"
        :config="entryNode"
        :value="entryValue"
        :record="recordObj"
        :hide-label="hideLabel"
      />
      <PresentedEntryView v-else :config="entryNode" :value="entryValue" :record="recordObj" :hide-label="hideLabel" />
    </div>
  </template>
</template>
