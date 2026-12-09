import { computed, shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { Plus } from '@lucide/vue'
import { createDeleteAction, provideActionRunner, useActionRunner } from '@/components/action'
import type { FormOperation, FormValues } from '@/components/form'
import {
  useBulkActions,
  useResourceTable,
  type BulkAction,
  type TableColumnDef,
  type TableEmptyStateConfig,
  type UseResourceTableOptions,
} from '@/components/table'
import type { ListQueryParams } from '@/lib/api-types'
import type { PermissionSubjectName } from '@/types/permission'
import { m } from '@/paraglide/messages'
import {
  useCrudMutations,
  type CrudMutationKeys,
  type CrudMutationMessages,
  type CrudRecord,
  type OptimisticPatchInput,
} from './useCrudMutations'
import { usePermissions } from './usePermissions'

export interface CrudResourceListKeys extends CrudMutationKeys {
  readonly list: (params: ListQueryParams) => readonly unknown[]
}

export interface CrudResourceColumnContext<
  TItem extends CrudRecord,
  TPatchPayload extends object,
  TResult extends CrudRecord,
  TDeleteTarget extends CrudRecord,
> {
  can: ReturnType<typeof usePermissions>['can']
  openEdit: (item: TItem) => void
  triggerDelete: (item: TDeleteTarget) => void
  optimisticPatch: (input: OptimisticPatchInput<TItem, TPatchPayload, TResult>) => Promise<TResult>
  hasBulkActions: boolean
}

export interface CrudResourceBulkContext {
  runBatch: ReturnType<typeof useBulkActions>['runBatch']
}

export interface CrudResourceFormConfig<
  TItem extends CrudRecord,
  TFormValues extends FormValues,
  TCreatePayload,
  TPatchPayload,
> {
  toValues: (editing: TItem | null) => TFormValues
  toPayload: (values: TFormValues, editing: TItem | null) => TCreatePayload | TPatchPayload
  createTitle: MaybeRefOrGetter<string>
  editTitle?: (editing: TItem) => string
  createSubmitLabel?: MaybeRefOrGetter<string>
  editSubmitLabel?: MaybeRefOrGetter<string>
}

export interface CrudResourceDeleteConfig<TDeleteTarget extends CrudRecord> {
  confirmTitle: () => string
  confirmDescription: (item: TDeleteTarget) => string
  onAfterDelete?: (item: TDeleteTarget) => void
}

export interface UseCrudResourceOptions<
  TItem extends CrudRecord,
  TFormValues extends FormValues = FormValues,
  TCreatePayload = Partial<TItem>,
  TPatchPayload extends object = Partial<TItem>,
  TResult extends CrudRecord = TItem,
  TDeleteTarget extends CrudRecord = TItem,
> {
  resource: Exclude<PermissionSubjectName, 'all'>
  keys: CrudResourceListKeys
  fetcher: NonNullable<UseResourceTableOptions<TItem>['fetcher']>
  createButtonLabel: MaybeRefOrGetter<string>
  mutations: {
    createFn?: (payload: TCreatePayload) => Promise<TResult>
    updateFn?: (id: string, data: TPatchPayload) => Promise<TResult>
    deleteFn?: (id: string) => Promise<void>
    extraInvalidateKeys?: MaybeRefOrGetter<readonly (readonly unknown[])[] | undefined>
    messages?: MaybeRefOrGetter<CrudMutationMessages>
    suppressValidationToast?: boolean
  }
  table: Omit<UseResourceTableOptions<TItem>, 'resource' | 'columns' | 'fetcher' | 'buildListQueryKey'> & {
    columns: (
      ctx: CrudResourceColumnContext<TItem, TPatchPayload, TResult, TDeleteTarget>,
    ) => readonly TableColumnDef<TItem>[]
  }
  bulkActions?: (ctx: CrudResourceBulkContext) => BulkAction[]
  delete?: CrudResourceDeleteConfig<TDeleteTarget>
  form?: CrudResourceFormConfig<TItem, TFormValues, TCreatePayload, TPatchPayload>
}

/**
 * 统一 CRUD 资源列表协调器：串联 CASL 权限、弹窗表单状态、TanStack Query 变更、
 * ActionModalHost、批量队列与服务端分页表格，消除 Feature ListView 中的重复胶水代码。
 */
export function useCrudResource<
  TItem extends CrudRecord,
  TFormValues extends FormValues = FormValues,
  TCreatePayload = Partial<TItem>,
  TPatchPayload extends object = Partial<TItem>,
  TResult extends CrudRecord = TItem,
  TDeleteTarget extends CrudRecord = TItem,
>(options: UseCrudResourceOptions<TItem, TFormValues, TCreatePayload, TPatchPayload, TResult, TDeleteTarget>) {
  const { can } = usePermissions()
  const canCreate = computed(() => can('create', options.resource))
  const canBulk = computed(() => can('bulk', options.resource))

  const formOpen = shallowRef(false)
  const editingRecord = shallowRef<TItem | null>(null)

  function openCreate() {
    if (!canCreate.value) return
    editingRecord.value = null
    formOpen.value = true
  }

  function openEdit(item: TItem) {
    if (!can('edit', options.resource, item)) return
    editingRecord.value = item
    formOpen.value = true
  }

  const mutations = useCrudMutations<TItem, TCreatePayload, TPatchPayload, TResult>({
    keys: options.keys,
    createFn: options.mutations.createFn,
    updateFn: options.mutations.updateFn,
    deleteFn: options.mutations.deleteFn,
    extraInvalidateKeys: options.mutations.extraInvalidateKeys,
    messages: options.mutations.messages,
    suppressValidationToast: options.mutations.suppressValidationToast,
  })

  const actionRunner = provideActionRunner(useActionRunner<TDeleteTarget>())

  const deleteAction = options.delete
    ? createDeleteAction<TDeleteTarget>({
        label: () => m.actions_delete(),
        confirmTitle: options.delete.confirmTitle,
        confirmDescription: options.delete.confirmDescription,
        onDelete: async (item) => {
          await mutations.deleteMutation.mutateAsync(item.id)
          list.pruneSelection([item.id])
          options.delete?.onAfterDelete?.(item)
        },
      })
    : null

  function triggerDelete(item: TDeleteTarget) {
    if (!deleteAction) {
      throw new Error(`useCrudResource(${options.resource}): delete config is not provided`)
    }
    actionRunner.trigger(deleteAction, item)
  }

  const bulk = useBulkActions({
    invalidate: mutations.invalidateAll,
    onCompleted: (summary) => {
      if (summary.succeededIds.length > 0) {
        list.pruneSelection(summary.succeededIds)
      }
    },
  })

  const bulkActions = computed<BulkAction[]>(() => {
    if (!canBulk.value || !options.bulkActions) return []
    return options.bulkActions({ runBatch: bulk.runBatch })
  })

  const columns = computed<readonly TableColumnDef<TItem>[]>(() =>
    options.table.columns({
      can,
      openEdit,
      triggerDelete,
      optimisticPatch: mutations.optimisticPatch,
      hasBulkActions: bulkActions.value.length > 0,
    }),
  )

  const { columns: _buildColumns, ...tableOptions } = options.table
  const list = useResourceTable<TItem>({
    ...tableOptions,
    resource: options.resource,
    columns,
    buildListQueryKey: options.keys.list,
    fetcher: options.fetcher,
  })

  const emptyState = computed<TableEmptyStateConfig>(() => ({
    actions: canCreate.value
      ? [
          {
            key: 'create',
            label: toValue(options.createButtonLabel),
            icon: Plus,
            onClick: openCreate,
          },
        ]
      : [],
  }))

  const formDefaultValues = computed<TFormValues>(() =>
    options.form ? options.form.toValues(editingRecord.value) : ({} as TFormValues),
  )

  const formTitle = computed(() => {
    if (!options.form) return ''
    if (editingRecord.value && options.form.editTitle) {
      return options.form.editTitle(editingRecord.value)
    }
    return toValue(options.form.createTitle)
  })

  const formSubmitLabel = computed(() => {
    if (!options.form) return m.actions_save()
    if (editingRecord.value) {
      return options.form.editSubmitLabel ? toValue(options.form.editSubmitLabel) : m.actions_save()
    }
    return options.form.createSubmitLabel ? toValue(options.form.createSubmitLabel) : m.actions_save()
  })

  async function handleFormSubmit(values: TFormValues) {
    if (!options.form) return
    const payload = options.form.toPayload(values, editingRecord.value)
    await mutations.submitRecord(payload, editingRecord.value?.id)
    formOpen.value = false
  }

  const formOverlayProps = computed(() => ({
    formKey: editingRecord.value?.id ?? 'create',
    operation: (editingRecord.value ? 'edit' : 'create') as FormOperation,
    title: formTitle.value,
    submitLabel: formSubmitLabel.value,
  }))

  const bulkProps = computed(() => ({
    bulkActions: bulkActions.value,
    bulkPending: bulk.isRunning.value,
    bulkProgress: bulk.progress.value,
  }))

  return {
    can,
    canCreate,
    formOpen,
    editingRecord,
    openCreate,
    openEdit,
    formDefaultValues,
    formTitle,
    formSubmitLabel,
    handleFormSubmit,
    formOverlayProps,
    bulkProps,
    mutations,
    actionRunner,
    triggerDelete,
    list,
    bulkActions,
    emptyState,
  }
}
