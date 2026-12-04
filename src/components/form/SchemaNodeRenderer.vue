<script setup lang="ts">
import { computed, watch } from 'vue'
import { InfolistNodeRenderer } from '@/components/infolist'
import { isSchemaLayoutNode, SchemaLayoutNodeRenderer } from '@/components/schema'
import FormWizard from './layouts/FormWizard.vue'
import SchemaFieldHost from './SchemaFieldHost.vue'
import { collectFieldNames, isFormFieldNode, isFormInfolistEntry, isFormNodeVisible } from './schema-utils'
import type { FormSchemaNode } from './types'
import { useFormSchemaContext } from './useFormSchema'

const { node } = defineProps<{
  node: FormSchemaNode
}>()

const ctx = useFormSchemaContext()
const isVisible = computed(() => isFormNodeVisible(node, ctx.values.value, ctx.operation.value))

watch(isVisible, (visible, wasVisible) => {
  if (!wasVisible || visible || !node.clearOnHide || isFormInfolistEntry(node)) return
  if (isFormFieldNode(node)) {
    ctx.setFieldValue(node.name, undefined)
    return
  }
  for (const fieldName of collectFieldNames([node])) {
    ctx.setFieldValue(fieldName, undefined)
  }
})
</script>

<template>
  <template v-if="isVisible">
    <SchemaLayoutNodeRenderer v-if="isSchemaLayoutNode(node)" :node="node" />
    <FormWizard v-else-if="node.kind === 'wizard'" :config="node" />
    <InfolistNodeRenderer v-else-if="isFormInfolistEntry(node)" :node="node" :record="ctx.values.value" />
    <SchemaFieldHost v-else :config="node" />
  </template>
</template>
