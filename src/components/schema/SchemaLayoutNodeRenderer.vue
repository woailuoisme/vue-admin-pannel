<script setup lang="ts">
import SchemaCallout from './layouts/SchemaCallout.vue'
import SchemaFieldset from './layouts/SchemaFieldset.vue'
import SchemaFlex from './layouts/SchemaFlex.vue'
import SchemaGrid from './layouts/SchemaGrid.vue'
import SchemaSection from './layouts/SchemaSection.vue'
import SchemaTabs from './layouts/SchemaTabs.vue'
import type { SchemaLayoutNode } from './types'

const { node } = defineProps<{
  node: SchemaLayoutNode
}>()
</script>

<template>
  <SchemaGrid v-if="node.kind === 'grid'" :config="node" />
  <SchemaSection v-else-if="node.kind === 'section'" :config="node" />
  <SchemaFieldset v-else-if="node.kind === 'fieldset'" :config="node" />
  <SchemaFlex v-else-if="node.kind === 'flex'" :config="node" />
  <SchemaCallout v-else-if="node.kind === 'callout'" :config="node" />
  <SchemaTabs v-else-if="node.kind === 'tabs'" :config="node" />
</template>
