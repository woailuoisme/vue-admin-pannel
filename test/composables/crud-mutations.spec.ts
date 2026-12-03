import { defineComponent } from 'vue'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDeleteAction, resolveActionValue } from '@/components/action'
import { useCrudMutations } from '@/composables/useCrudMutations'
import { ApiError } from '@/lib/api-error'
import type { PaginatedResponse } from '@/lib/api-types'
import { i18n } from '@/locales'

const { mockToastSuccess, mockToastError } = vi.hoisted(() => ({
  mockToastSuccess: vi.fn<(...args: unknown[]) => unknown>(),
  mockToastError: vi.fn<(...args: unknown[]) => unknown>(),
}))

vi.mock('vue-sonner', () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
    warning: vi.fn<(...args: unknown[]) => unknown>(),
  },
}))

interface TestRecord {
  id: string
  name: string
  status: 'active' | 'archived'
}

const demoKeys = {
  all: ['demo'] as const,
  lists: ['demo', 'list'] as const,
  detail: (id: string) => ['demo', 'detail', id] as const,
}

describe('useCrudMutations & createDeleteAction', () => {
  beforeEach(() => {
    mockToastSuccess.mockReset()
    mockToastError.mockReset()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('handles create/update mutations, invalidates extra keys, and suppresses 422 toast during submitRecord', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const createFn = vi.fn<(payload: { name: string }) => Promise<TestRecord>>(async (payload) => {
      if (payload.name === 'bad') {
        throw new ApiError(422, {
          code: 'VALIDATION_FAILED',
          message: 'Invalid name',
          errors: { name: ['Invalid name'] },
        })
      }
      return { id: 'd2', name: payload.name, status: 'active' }
    })
    const updateFn = vi.fn<(id: string, patch: { name?: string }) => Promise<TestRecord>>(async (id, patch) => ({
      id,
      name: patch.name ?? 'Updated',
      status: 'active',
    }))

    let muts!: ReturnType<typeof useCrudMutations<TestRecord, { name: string }, { name?: string }>>
    const Host = defineComponent({
      setup() {
        muts = useCrudMutations({
          keys: demoKeys,
          createFn,
          updateFn,
          extraInvalidateKeys: [['overview']],
          messages: () => ({ created: 'Created!', updated: 'Updated!' }),
        })
        return {}
      },
      template: '<div />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [[VueQueryPlugin, { queryClient }], i18n] },
    })

    // 422 error inside submitRecord should reject without triggering error toast
    await expect(muts.submitRecord({ name: 'bad' })).rejects.toBeInstanceOf(ApiError)
    expect(mockToastError).not.toHaveBeenCalled()

    await expect(muts.submitRecord({ name: 'good' })).resolves.toEqual({
      id: 'd2',
      name: 'good',
      status: 'active',
    })
    expect(mockToastSuccess).toHaveBeenCalledWith('Created!')
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['demo'] })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['overview'] })

    await expect(muts.submitRecord({ name: 'renamed' }, 'd2')).resolves.toEqual({
      id: 'd2',
      name: 'renamed',
      status: 'active',
    })
    expect(updateFn).toHaveBeenCalledWith('d2', { name: 'renamed' })
    wrapper.unmount()
  })

  it('queues same-record optimisticPatch sequentially and rolls back failed update', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const listKey = ['demo', 'list', { page: 1 }] as const
    const initial: PaginatedResponse<TestRecord> = {
      items: [{ id: 'd1', name: 'Alpha', status: 'active' }],
      meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    }
    queryClient.setQueryData(listKey, initial)

    const callOrder: string[] = []
    let releaseFirst!: () => void
    const updateFn = vi
      .fn<(id: string, patch: { status?: 'active' | 'archived' }) => Promise<TestRecord>>()
      .mockImplementationOnce(
        () =>
          new Promise<TestRecord>((resolve) => {
            callOrder.push('first:start')
            releaseFirst = () => {
              callOrder.push('first:end')
              resolve({ id: 'd1', name: 'Alpha', status: 'archived' })
            }
          }),
      )
      .mockRejectedValueOnce(new Error('Patch failed'))

    let muts!: ReturnType<typeof useCrudMutations<TestRecord, Partial<TestRecord>, { status?: 'active' | 'archived' }>>
    const Host = defineComponent({
      setup() {
        muts = useCrudMutations({
          keys: demoKeys,
          updateFn,
        })
        return {}
      },
      template: '<div />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [[VueQueryPlugin, { queryClient }], i18n] },
    })

    const first = muts.optimisticPatch({ id: 'd1', data: { status: 'archived' } })
    const second = muts.optimisticPatch({ id: 'd1', data: { status: 'active' } })

    await vi.waitFor(() => {
      expect(callOrder).toEqual(['first:start'])
    })
    releaseFirst()

    await expect(first).resolves.toMatchObject({ status: 'archived' })
    await expect(second).rejects.toThrow('Patch failed')
    expect(queryClient.getQueryData<PaginatedResponse<TestRecord>>(listKey)?.items[0]?.status).toBe('archived')
    expect(mockToastError).toHaveBeenCalledWith('Patch failed')
    wrapper.unmount()
  })

  it('supports suppressErrorToast and mapResultToItem without polluting list cache with detail fields', async () => {
    interface ListRow {
      id: string
      status: 'pending' | 'paid'
      updatedAt: string
      customerName: string
    }
    interface DetailResult {
      id: string
      status: 'pending' | 'paid'
      updatedAt: string
      items: readonly string[]
    }

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const listKey = ['demo', 'list', { page: 1 }] as const
    const detailKey = demoKeys.detail('d1')

    queryClient.setQueryData<PaginatedResponse<ListRow>>(listKey, {
      items: [{ id: 'd1', status: 'pending', updatedAt: '2026-01-01T00:00:00Z', customerName: 'Alice' }],
      meta: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    })
    queryClient.setQueryData<DetailResult>(detailKey, {
      id: 'd1',
      status: 'pending',
      updatedAt: '2026-01-01T00:00:00Z',
      items: ['SKU-1'],
    })

    const updateFn = vi
      .fn<(id: string, patch: { status?: 'pending' | 'paid' }) => Promise<DetailResult>>()
      .mockResolvedValueOnce({
        id: 'd1',
        status: 'paid',
        updatedAt: '2026-01-02T00:00:00Z',
        items: ['SKU-1'],
      })
      .mockRejectedValueOnce(new Error('Silent rollback'))

    let muts!: ReturnType<typeof useCrudMutations<ListRow, never, { status?: 'pending' | 'paid' }, DetailResult>>
    const Host = defineComponent({
      setup() {
        muts = useCrudMutations<ListRow, never, { status?: 'pending' | 'paid' }, DetailResult>({
          keys: demoKeys,
          updateFn,
        })
        return {}
      },
      template: '<div />',
    })

    const wrapper = mount(Host, {
      global: { plugins: [[VueQueryPlugin, { queryClient }], i18n] },
    })

    await muts.optimisticPatch({
      id: 'd1',
      data: { status: 'paid' },
      mapResultToItem: (result) => ({ status: result.status, updatedAt: result.updatedAt }),
    })

    const updatedRow = queryClient.getQueryData<PaginatedResponse<ListRow>>(listKey)?.items[0]
    expect(updatedRow).toEqual({
      id: 'd1',
      status: 'paid',
      updatedAt: '2026-01-02T00:00:00Z',
      customerName: 'Alice',
    })
    expect('items' in (updatedRow ?? {})).toBe(false)
    expect(queryClient.getQueryData<DetailResult>(detailKey)?.status).toBe('paid')

    await expect(
      muts.optimisticPatch({
        id: 'd1',
        data: { status: 'pending' },
        suppressErrorToast: true,
      }),
    ).rejects.toThrow('Silent rollback')

    expect(mockToastError).not.toHaveBeenCalled()
    expect(queryClient.getQueryData<PaginatedResponse<ListRow>>(listKey)?.items[0]?.status).toBe('paid')
    expect(queryClient.getQueryData<DetailResult>(detailKey)?.status).toBe('paid')
    wrapper.unmount()
  })

  it('builds confirmation-gated delete action via createDeleteAction', async () => {
    const onDelete = vi.fn<(item: TestRecord) => Promise<void>>(async () => {})
    const action = createDeleteAction<TestRecord>({
      confirmTitle: () => 'Confirm delete',
      confirmDescription: (item) => `Delete ${item.name}?`,
      onDelete,
    })

    const row: TestRecord = { id: 'd1', name: 'Item A', status: 'active' }
    const config = action.toConfig()
    expect(resolveActionValue(config.requiresConfirmation, row)).toBe(true)
    expect(resolveActionValue(config.confirmTitle, row)).toBe('Confirm delete')
    expect(resolveActionValue(config.confirmDescription, row)).toBe('Delete Item A?')
    await config.handler?.(row)
    expect(onDelete).toHaveBeenCalledWith(row)
  })
})
