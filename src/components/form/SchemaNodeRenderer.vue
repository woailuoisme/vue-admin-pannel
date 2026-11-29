<script setup lang="ts">
import { computed, watch } from 'vue'
import FormCallout from './layouts/FormCallout.vue'
import FormFieldset from './layouts/FormFieldset.vue'
import FormFlex from './layouts/FormFlex.vue'
import FormGrid from './layouts/FormGrid.vue'
import FormSection from './layouts/FormSection.vue'
import FormTabs from './layouts/FormTabs.vue'
import FormWizard from './layouts/FormWizard.vue'
import SchemaFieldHost from './SchemaFieldHost.vue'
import { isFormNodeVisible } from './schema-utils'
import type { FormSchemaNode } from './types'
import { useFormSchemaContext } from './useFormSchema'

const { node } = defineProps<{
  node: FormSchemaNode
}>()

const ctx = useFormSchemaContext()
const isVisible = computed(() => isFormNodeVisible(node, ctx.values.value, ctx.operation.value))

watch(isVisible, (visible, wasVisible) => {
  if (wasVisible && !visible && node.clearOnHide && 'name' in node) {
    ctx.setFieldValue(node.name, undefined)
  }
})
</script>

<template>
  <template v-if="isVisible">
    <FormGrid v-if="node.kind === 'grid'" :config="node" />
    <FormSection v-else-if="node.kind === 'section'" :config="node" />
    <FormFieldset v-else-if="node.kind === 'fieldset'" :config="node" />
    <FormFlex v-else-if="node.kind === 'flex'" :config="node" />
    <FormCallout v-else-if="node.kind === 'callout'" :config="node" />
    <FormTabs v-else-if="node.kind === 'tabs'" :config="node" />
    <FormWizard v-else-if="node.kind === 'wizard'" :config="node" />
    <SchemaFieldHost v-else :config="node" />
  </template>
</template>
