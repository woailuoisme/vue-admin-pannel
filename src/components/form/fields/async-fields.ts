import { defineAsyncComponent } from 'vue'

export const FormCodeField = defineAsyncComponent(() => import('./FormCodeField.vue'))
export const FormFileUploadField = defineAsyncComponent(() => import('./FormFileUploadField.vue'))
export const FormMarkdownField = defineAsyncComponent(() => import('./FormMarkdownField.vue'))
export const FormRichEditorField = defineAsyncComponent(() => import('./FormRichEditorField.vue'))
