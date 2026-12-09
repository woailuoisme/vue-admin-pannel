import { defineAsyncComponent } from 'vue'

export { default as DetailItem } from './DetailItem.vue'
export { default as DetailKeyValue } from './DetailKeyValue.vue'
export { default as DetailList } from './DetailList.vue'
export { default as DetailRepeatable, type DetailRepeatableColumn } from './DetailRepeatable.vue'
export const AsyncDetailCodeBlock = defineAsyncComponent(() => import('./DetailCodeBlock.vue'))
