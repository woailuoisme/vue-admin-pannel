import { computed, readonly, shallowRef, toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { provideActionRunner, useActionRunner } from '@/components/action'
import { createResourceDeleteAction } from '../presets'
import type { AnyResourceDefinition, ResourceAction, ResourceOptimisticPatchInput, ResourceRecord } from '../types'
import { provideResourceShowScope, useCan } from './useResourceContext'
import { useResourceMutations } from './useResourceMutations'

export interface UseResourcePageRuntimeOptions {
  resource: MaybeRefOrGetter<AnyResourceDefinition>
  listActive: Ref<boolean>
  formActive: Ref<boolean>
  showActive: Ref<boolean>
  onDeleted?: (item: ResourceRecord) => Promise<void> | void
}

/**
 * 统一 ResourceListPage 与 ResourceShowPage 的权限、变更引擎、乐观更新、删除动作与详情作用域提供。
 */
export function useResourcePageRuntime(options: UseResourcePageRuntimeOptions) {
  const resolvedResource = computed(() => toValue(options.resource))
  const { t, locale } = useI18n()
  const { can } = useCan()

  const updating = shallowRef(false)

  const deps = resolvedResource.value.setup?.({
    listActive: readonly(options.listActive),
    formActive: readonly(options.formActive),
    showActive: readonly(options.showActive),
  })

  function checkPermission(action: ResourceAction, record?: ResourceRecord) {
    return can(resolvedResource.value.name, action, record)
  }

  const mutations = useResourceMutations<ResourceRecord, Record<string, unknown>, object>({
    resource: () => resolvedResource.value.name,
    extraInvalidateKeys: () => resolvedResource.value.invalidateKeys,
    messages: () => ({
      created: resolvedResource.value.messages?.created?.(),
      updated: resolvedResource.value.messages?.updated?.(),
      deleted: resolvedResource.value.messages?.deleted?.(),
    }),
  })

  const actionRunner = provideActionRunner(useActionRunner<ResourceRecord>())

  const deleteAction = createResourceDeleteAction<ResourceRecord>({
    resource: resolvedResource,
    t,
    onDelete: async (item) => {
      await mutations.deleteMutation.mutateAsync(item.id)
      await options.onDeleted?.(item)
    },
  })

  async function handleOptimisticPatch(input: ResourceOptimisticPatchInput<ResourceRecord, object>): Promise<unknown> {
    updating.value = true
    try {
      return await mutations.optimisticPatch(input)
    } finally {
      updating.value = false
    }
  }

  provideResourceShowScope({
    deps,
    updating: readonly(updating),
    onOptimisticPatch: handleOptimisticPatch,
    can: checkPermission,
  })

  return {
    t,
    locale,
    can,
    deps,
    updating: readonly(updating),
    checkPermission,
    mutations,
    actionRunner,
    deleteAction,
    handleOptimisticPatch,
  }
}
