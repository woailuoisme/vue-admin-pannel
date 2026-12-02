import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { AnyResourceDefinition, ResourceAction, ResourceRecord } from '../types'
import { useResourceOne } from './useResourceQueries'

export interface UseResourceDetailControllerOptions {
  resource: MaybeRefOrGetter<AnyResourceDefinition>
  id: MaybeRefOrGetter<string | null | undefined>
  enabled?: MaybeRefOrGetter<boolean>
  can?: (action: ResourceAction, record?: ResourceRecord) => boolean
  allowEdit?: MaybeRefOrGetter<boolean>
  allowDelete?: MaybeRefOrGetter<boolean>
}

/**
 * 统一详情页（ResourceShowPage）与快速预览抽屉（ResourcePreviewSheet）的查询与权限控制状态
 */
export function useResourceDetailController(options: UseResourceDetailControllerOptions) {
  const res = computed(() => toValue(options.resource))
  const resolvedId = computed(() => toValue(options.id) ?? null)
  const showConfig = computed(() => {
    if (!res.value.show) {
      throw new Error(`Resource "${res.value.name}" does not define a "show" configuration.`)
    }
    return res.value.show
  })

  const detailState = useResourceOne<ResourceRecord>({
    resource: () => res.value.name,
    id: resolvedId,
    enabled: options.enabled,
  })

  const canEdit = computed(() => {
    const record = detailState.data.value
    if (!record || !res.value.form || res.value.form.allowEdit === false) return false
    if (options.allowEdit !== undefined && !toValue(options.allowEdit)) return false
    return options.can ? options.can('edit', record) : true
  })

  const canDelete = computed(() => {
    const record = detailState.data.value
    if (!record) return false
    if (options.allowDelete !== undefined && !toValue(options.allowDelete)) return false
    return options.can ? options.can('delete', record) : true
  })

  const showUrl = computed(() => {
    if (!resolvedId.value) return undefined
    return res.value.routes?.show?.(resolvedId.value) ?? `/${res.value.name}/${resolvedId.value}`
  })

  return {
    showConfig,
    detailState,
    canEdit,
    canDelete,
    showUrl,
  }
}
