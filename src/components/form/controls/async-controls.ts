import { defineAsyncComponent } from 'vue'

export const FileUploadControl = defineAsyncComponent(() => import('./FileUploadControl.vue'))
export const CodeControl = defineAsyncComponent(() => import('./CodeControl.vue'))
export const RichEditorControl = defineAsyncComponent(() => import('@/components/editor/TiptapEditor.vue'))
