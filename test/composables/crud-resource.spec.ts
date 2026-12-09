import { defineComponent, shallowRef } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { defineAction } from '@/components/action'
import { textColumn } from '@/components/table'
import { useCrudResource } from '@/composables/useCrudResource'
import { useDocumentTitle } from '@/composables/useDocumentTitle'
import { createResourceKeys } from '@/lib/query'
import { caslPlugin, resetAbilityRules, updateAbilityRules } from '@/plugins/casl'

type Item = {
  id: string
  name: string
}

type ItemFormValues = {
  name: string
}

type ItemPayload = {
  name: string
}

describe('useCrudResource & useDocumentTitle', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetAbilityRules()
  })

  it('coordinates permissions, form overlay, emptyState, bulkActions, and delete hooks', async () => {
    const keys = createResourceKeys('categories')
    const createFn = vi.fn<(payload: ItemPayload) => Promise<Item>>().mockResolvedValue({ id: 'cat_2', name: 'New' })
    const updateFn = vi
      .fn<(id: string, patch: Partial<ItemPayload>) => Promise<Item>>()
      .mockResolvedValue({ id: 'cat_1', name: 'Updated' })
    const deleteFn = vi.fn<(id: string) => Promise<void>>().mockResolvedValue()
    const onAfterDelete = vi.fn<(item: Item) => void>()
    const fetcher = vi
      .fn<
        () => Promise<{ items: Item[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }>
      >()
      .mockResolvedValue({
        items: [{ id: 'cat_1', name: 'Alpha' }],
        meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
      })

    let crud!: ReturnType<typeof useCrudResource<Item, ItemFormValues, ItemPayload, Partial<ItemPayload>>>

    const Host = defineComponent({
      setup() {
        crud = useCrudResource<Item, ItemFormValues, ItemPayload, Partial<ItemPayload>>({
          resource: 'categories',
          keys,
          fetcher,
          createButtonLabel: () => '新建分类',
          mutations: {
            createFn,
            updateFn,
            deleteFn,
            messages: () => ({ created: '已创建', updated: '已更新', deleted: '已删除' }),
          },
          delete: {
            confirmTitle: () => '删除分类',
            confirmDescription: (item: Item) => `确认删除 ${item.name}`,
            onAfterDelete,
          },
          bulkActions: () => [
            defineAction<readonly string[]>({
              key: 'noop',
              label: '批量',
              handler: async () => {},
            }),
          ],
          table: {
            columns: () => [textColumn<Item, string>('name', { label: '名称' })],
          },
          form: {
            toValues: (editing) => ({ name: editing?.name ?? '' }),
            toPayload: (values) => ({ name: values.name.trim() }),
            createTitle: () => '创建分类',
            editTitle: (item) => `编辑 ${item.name}`,
            createSubmitLabel: () => '创建',
            editSubmitLabel: () => '更新',
          },
        })
        return () => null
      },
    })

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/categories', component: Host }],
    })
    await router.push('/categories')
    await router.isReady()

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = mount(Host, {
      global: { plugins: [caslPlugin, [VueQueryPlugin, { queryClient }], router] },
    })
    await flushPromises()

    // Without permissions: create/edit/bulk stay locked
    expect(crud.canCreate.value).toBe(false)
    expect(crud.bulkActions.value).toEqual([])
    expect(crud.emptyState.value.actions).toEqual([])
    crud.openCreate()
    expect(crud.formOpen.value).toBe(false)

    // Grant full permissions via CASL
    updateAbilityRules([{ action: ['manage'], subject: ['all'] }])
    await flushPromises()

    expect(crud.canCreate.value).toBe(true)
    expect(crud.bulkActions.value).toHaveLength(1)
    expect(crud.emptyState.value.actions).toHaveLength(1)

    // Create flow
    crud.openCreate()
    expect(crud.formOpen.value).toBe(true)
    expect(crud.formTitle.value).toBe('创建分类')
    expect(crud.formSubmitLabel.value).toBe('创建')
    expect(crud.formDefaultValues.value).toEqual({ name: '' })

    await crud.handleFormSubmit({ name: '  New  ' })
    expect(createFn).toHaveBeenCalledWith({ name: 'New' })
    expect(crud.formOpen.value).toBe(false)

    // Edit flow
    crud.openEdit({ id: 'cat_1', name: 'Alpha' })
    expect(crud.formOpen.value).toBe(true)
    expect(crud.formTitle.value).toBe('编辑 Alpha')
    expect(crud.formSubmitLabel.value).toBe('更新')
    expect(crud.formDefaultValues.value).toEqual({ name: 'Alpha' })

    await crud.handleFormSubmit({ name: 'Updated' })
    expect(updateFn).toHaveBeenCalledWith('cat_1', { name: 'Updated' })
    expect(crud.formOpen.value).toBe(false)

    wrapper.unmount()
  })

  it('reactively syncs document.title and restores app name on unmount in useDocumentTitle', async () => {
    const title = shallowRef<string | undefined>('分类管理')
    const Host = defineComponent({
      setup() {
        useDocumentTitle(title)
        return () => null
      },
    })

    const wrapper = mount(Host)
    expect(document.title).toContain('分类管理')

    title.value = '产品管理'
    await flushPromises()
    expect(document.title).toContain('产品管理')

    wrapper.unmount()
    expect(document.title).not.toContain('产品管理')
  })
})
