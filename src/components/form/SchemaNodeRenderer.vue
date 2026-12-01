<script setup lang="ts">
import { computed, watch } from 'vue'
import { InfolistNodeRenderer } from '@/components/infolist'
import {
  SchemaCallout,
  SchemaFieldset,
  SchemaFlex,
  SchemaGrid,
  SchemaSection,
  SchemaTabs,
} from '@/components/schema'
import FormWizard from './layouts/FormWizard.vue'
import SchemaFieldHost from './SchemaFieldHost.vue'
import { isFormInfolistEntry, isFormNodeVisible } from './schema-utils'
import type { FormSchemaNode } from './types'
import { useFormSchemaContext } from './useFormSchema'

const { node } = defineProps<{
  node: FormSchemaNode
}>()

const ctx = useFormSchemaContext()
const isVisible = computed(() => isFormNodeVisible(node, ctx.values.value, ctx.operation.value))

watch(isVisible, (visible, wasVisible) => {
  if (wasVisible && !visible && node.clearOnHide && 'name' in node && !isFormInfolistEntry(node)) {
    ctx.setFieldValue(node.name, undefined)
  }
})
</script>

<template>
  <template v-if="isVisible">
    <SchemaGrid v-if="node.kind === 'grid'" :config="node" />
    <SchemaSection v-else-if="node.kind === 'section'" :config="node" />
    <SchemaFieldset v-else-if="node.kind === 'fieldset'" :config="node" />
    <SchemaFlex v-else-if="node.kind === 'flex'" :config="node" />
    <SchemaCallout v-else-if="node.kind === 'callout'" :config="node" />
    <SchemaTabs v-else-if="node.kind === 'tabs'" :config="node" />
    <FormWizard v-else-if="node.kind === 'wizard'" :config="node" />
    <InfolistNodeRenderer
      v-else-if="isFormInfolistEntry(node)"
      :node="node"
      :record="ctx.values.value"
    />
    <SchemaFieldHost v-else :config="node" />
  </template>
</template>
