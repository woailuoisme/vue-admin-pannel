import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { setupServer } from 'msw/node'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { notify } from '@/components/notification'
import { useTableImportWizard } from '@/components/table/transfer/useTableImportWizard'
import ProductsListView from '@/features/products/ProductsListView.vue'
import { ApiError } from '@/lib/api-error'
import { buildMultipartFilePayload, parseContentDispositionFilename } from '@/lib/download'
import { http } from '@/lib/http'
import { categoriesCollection, productsCollection, resetMockDatabase } from '@/mocks/db'
import { buildTabularExportBlob, parseTabularUploadFile, XLSX_MIME } from '@/mocks/excel'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { wireAuthRuntime } from '@/plugins/auth-runtime'
import { caslPlugin, resetAbilityRules } from '@/plugins/casl'
import { useAuthStore } from '@/stores/auth'
import { m } from '@/paraglide/messages'

const server = setupServer(...handlers)
let teardownAuthRuntime: (() => void) | null = null

function createProductsRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/products', component: { template: '<div />' } }],
  })
}

async function waitForUi(ms = 40) {
  await flushPromises()
  await new Promise((resolve) => setTimeout(resolve, ms))
  await flushPromises()
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

beforeEach(async () => {
  setActivePinia(createPinia())
  teardownAuthRuntime = wireAuthRuntime({ authStore: useAuthStore() })
  resetAuthAndIdempotencyState()
  resetAbilityRules()
  await resetMockDatabase()
})

afterEach(() => {
  teardownAuthRuntime?.()
  teardownAuthRuntime = null
  server.resetHandlers()
  resetAbilityRules()
  localStorage.clear()
  vi.restoreAllMocks()
})

afterAll(() => server.close())

describe('Server-driven table Excel export & import', () => {
  it('sanitizes filenames/headers, prevents XLSX formula injection, and guards template 403', async () => {
    expect(parseContentDispositionFilename('attachment; filename="../../etc/..passwd.xlsx"')).toBe('passwd.xlsx')
    expect(parseContentDispositionFilename("attachment; filename*=UTF-8''%E4%BA%A7%E5%93%81.xlsx")).toBe('产品.xlsx')

    const multipart = await buildMultipartFilePayload(
      new File(['hello'], 'test.xlsx', { type: 'application/octet-stream\r\nX-Injected: bad' }),
    )
    const multipartHead = new TextDecoder().decode(multipart.body.subarray(0, 180))
    expect(multipartHead).not.toContain('X-Injected: bad')

    const xlsxFormulaBlob = await buildTabularExportBlob({
      sheetName: 'Safety',
      columns: [{ key: 'title', label: '=SUM(A1)' }],
      rows: [{ title: '=cmd|calc' }],
    })
    const reparsed = await parseTabularUploadFile(new File([xlsxFormulaBlob], 'safety.xlsx'))
    expect(reparsed.headers).toEqual(["'=SUM(A1)"])
    expect(reparsed.rows[0]?.values["'=SUM(A1)"]).toBe("'=cmd|calc")

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'viewer@example.com', password: 'Viewer123!' })
    await expect(http.download('/products/import/template?format=xlsx')).rejects.toMatchObject({ status: 403 })

    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const { blob, filename } = await http.download('/products/export', {
      method: 'POST',
      body: {
        format: 'xlsx',
        scope: 'all',
        columns: [
          { key: 'sku', label: 'SKU编码' },
          { key: 'name', label: '产品名称' },
        ],
      },
    })
    expect(filename).toContain('products-')
    expect(blob.size).toBeGreaterThan(200)

    const parsed = await parseTabularUploadFile(new File([blob], 'exported.xlsx', { type: blob.type }))
    expect(parsed.headers).toEqual(['SKU编码', '产品名称'])
    expect(parsed.rows.length).toBe(productsCollection.count())

    await expect(
      http.download('/products/export', {
        method: 'POST',
        body: { format: 'xlsx', scope: 'all', columns: [] },
      }),
    ).rejects.toBeInstanceOf(ApiError)
  })

  it('exports selected rows from DataTableBulkBar with customized column headers', async () => {
    const router = createProductsRouter()
    await router.push('/products')
    await router.isReady()

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const capturedBlobs: Blob[] = []
    const originalCreateObjectUrl = URL.createObjectURL
    URL.createObjectURL = vi.fn<(obj: Blob | MediaSource) => string>((obj) => {
      if (obj instanceof Blob) {
        capturedBlobs.push(obj)
      }
      return 'blob:mock-download'
    })
    URL.revokeObjectURL = vi.fn<() => void>()

    const wrapper = mount(ProductsListView, {
      attachTo: document.body,
      global: { plugins: [router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })

    try {
      await waitForUi()

      const checkboxes = wrapper.findAll('button[role="checkbox"]')
      expect(checkboxes.length).toBeGreaterThanOrEqual(3)
      await checkboxes[1]!.trigger('click')
      await checkboxes[2]!.trigger('click')
      await flushPromises()

      const bulkBar = document.body.querySelector('[data-slot="data-table-bulk-bar"]')
      expect(bulkBar).not.toBeNull()
      const bulkExportBtn = Array.from(bulkBar!.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(m.actions_export()),
      )
      expect(bulkExportBtn).toBeDefined()
      bulkExportBtn!.click()
      await flushPromises()

      const dialog = document.body.querySelector('[role="dialog"]')!
      expect(dialog.textContent).toContain(m.table_export_title())

      const headerInputs = Array.from(dialog.querySelectorAll('input'))
      expect(headerInputs.length).toBeGreaterThanOrEqual(2)
      headerInputs[0]!.value = '自定义产品列'
      headerInputs[0]!.dispatchEvent(new Event('input', { bubbles: true }))
      await flushPromises()

      // Uncheck second column
      const switches = Array.from(dialog.querySelectorAll('button[role="switch"]'))
      expect(switches.length).toBeGreaterThanOrEqual(2)
      ;(switches[1] as HTMLButtonElement).click()
      await flushPromises()

      const exportSubmitBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(m.table_export_submit()),
      )
      expect(exportSubmitBtn).toBeDefined()
      exportSubmitBtn!.click()

      await vi.waitFor(() => {
        expect(capturedBlobs).toHaveLength(1)
      })

      const parsed = await parseTabularUploadFile(new File([capturedBlobs[0]!], 'selected.xlsx'))
      expect(parsed.headers[0]).toBe('自定义产品列')
      expect(parsed.rows).toHaveLength(2)
    } finally {
      wrapper.unmount()
      URL.createObjectURL = originalCreateObjectUrl
    }
  })

  it('completes 4-step Excel import wizard and keeps completed status if onCompleted throws', async () => {
    const router = createProductsRouter()
    await router.push('/products')
    await router.isReady()

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const downloadSpy = vi.fn<(obj: Blob | MediaSource) => string>(() => 'blob:mock-xlsx')
    const originalCreateObjectUrl = URL.createObjectURL
    URL.createObjectURL = downloadSpy
    URL.revokeObjectURL = vi.fn<() => void>()

    try {
      const existingProduct = productsCollection.all()[0]!
      const validCategory = categoriesCollection.all()[0]!

      // Build XLSX with an intentional blank row to verify exact spreadsheet row numbering (#5 vs #4)
      const xlsxInputBlob = await buildTabularExportBlob({
        sheetName: 'ImportBatch',
        columns: [
          { key: 'sku', label: 'SKU' },
          { key: 'name', label: '商品名称' },
          { key: 'category', label: '产品分类' },
          { key: 'priceYuan', label: '售价(元)' },
          { key: 'stock', label: '库存' },
          { key: 'status', label: '状态' },
        ],
        rows: [
          {
            sku: existingProduct.sku,
            name: '已通过表格更新商品名',
            category: validCategory.name,
            priceYuan: '399.00',
            stock: 88,
            status: 'active',
          },
          { sku: '', name: '', category: '', priceYuan: '', stock: '', status: '' },
          {
            sku: 'NEW-XLSX-901',
            name: '全链路导入新品',
            category: validCategory.slug,
            priceYuan: '520.50',
            stock: 25,
            status: 'active',
          },
          {
            sku: 'BAD-ROW-001',
            name: '错误分类测试行',
            category: '不存在分类',
            priceYuan: '-10',
            stock: 5,
            status: 'active',
          },
        ],
      })
      const xlsxInput = new File([xlsxInputBlob], 'products-batch.xlsx', { type: XLSX_MIME })

      const wrapper = mount(ProductsListView, {
        attachTo: document.body,
        global: { plugins: [router, [VueQueryPlugin, { queryClient }], caslPlugin] },
      })

      try {
        await waitForUi()

        const importTrigger = wrapper.findAll('button').find((b) => b.text().includes(m.actions_import()))
        expect(importTrigger).toBeDefined()
        await importTrigger!.trigger('click')
        await flushPromises()

        const dialog = document.body.querySelector('[role="dialog"]')!
        const templateBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(m.table_import_download_xlsx_template()),
        )
        expect(templateBtn).toBeDefined()
        templateBtn!.click()
        await vi.waitFor(() => {
          expect(downloadSpy).toHaveBeenCalledTimes(1)
        })

        const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement
        Object.defineProperty(fileInput, 'files', { value: [xlsxInput], configurable: true })
        fileInput.dispatchEvent(new Event('change', { bubbles: true }))

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain(m.table_import_mapping_target_col())
        })

        // Verify create-only mode flags duplicate existing SKU cleanly
        const createOnlyToggle = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(m.table_import_mode_create()),
        )
        expect(createOnlyToggle).toBeDefined()
        createOnlyToggle!.click()
        await flushPromises()

        const dryRunBtn = Array.from(dialog.querySelectorAll('button')).find(
          (b) => !b.hasAttribute('disabled') && b.textContent?.trim() === m.table_import_run_dry_run(),
        )!
        dryRunBtn.click()

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain(m.table_import_preview_errors_title())
        })
        expect(dialog.textContent).toContain('#5')

        // Go back to mapping by clicking the completed step trigger in StepTimeline
        const mappingStepBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(m.table_import_steps_mapping()),
        )
        expect(mappingStepBtn).toBeDefined()
        expect(mappingStepBtn?.hasAttribute('disabled')).toBe(false)
        mappingStepBtn!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
        await flushPromises()
        expect(dialog.textContent).toContain(m.table_import_mapping_target_col())

        const upsertToggle = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent?.includes('SKU'))!
        upsertToggle.click()
        await flushPromises()

        Array.from(dialog.querySelectorAll('button'))
          .find((b) => !b.hasAttribute('disabled') && b.textContent?.trim() === m.table_import_run_dry_run())!
          .click()

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain(m.table_import_start_import({ count: 2 }))
        })

        const startBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(m.table_import_start_import({ count: 2 })),
        )!
        startBtn.click()

        await vi.waitFor(
          () => {
            expect(dialog.textContent).toContain(m.table_import_job_completed())
          },
          { timeout: 3000 },
        )

        expect(productsCollection.findFirst((q) => q.where({ sku: 'NEW-XLSX-901' }))?.name).toBe('全链路导入新品')
        expect(productsCollection.findFirst((q) => q.where({ id: existingProduct.id }))?.name).toBe(
          '已通过表格更新商品名',
        )

        const failureReportBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(m.table_import_download_failure_report()),
        )
        expect(failureReportBtn).toBeDefined()
        failureReportBtn!.click()
        await vi.waitFor(() => {
          expect(downloadSpy).toHaveBeenCalledTimes(2)
        })
      } finally {
        wrapper.unmount()
      }

      // Direct composable check: onCompleted error must not flip completed job status back to failed
      let wizardApi!: ReturnType<typeof useTableImportWizard>
      const Host = {
        setup() {
          wizardApi = useTableImportWizard({
            getResource: () => 'products',
            getConfig: () => ({
              fields: [{ key: 'sku', label: () => 'SKU', required: true }],
              onCompleted: () => Promise.reject(new Error('Refresh failed')),
            }),
            onTableRefresh: () => Promise.resolve(),
          })
          return () => null
        },
      }
      const wizardWrapper = mount(Host)
      try {
        const okBlob = await buildTabularExportBlob({
          sheetName: 'Single',
          columns: [
            { key: 'sku', label: 'SKU' },
            { key: 'name', label: '商品名称' },
            { key: 'category', label: '产品分类' },
            { key: 'priceYuan', label: '售价(元)' },
            { key: 'stock', label: '库存' },
          ],
          rows: [
            {
              sku: 'SAFE-ONE',
              name: '单行商品',
              category: validCategory.slug,
              priceYuan: '99.00',
              stock: 10,
            },
          ],
        })
        const okFile = new File([okBlob], 'single.xlsx', { type: XLSX_MIME })
        await wizardApi.selectFile(okFile)
        await wizardApi.startImport()
        await vi.waitFor(() => {
          expect(wizardApi.jobProgress.value?.status).toBe('completed')
        })
        expect(wizardApi.errorMessage.value).toBe('Refresh failed')
      } finally {
        wizardWrapper.unmount()
      }
    } finally {
      URL.createObjectURL = originalCreateObjectUrl
    }
  })

  it('aborts in-flight template download and suppresses notify.error when DataTableImportDialog unmounts', async () => {
    const router = createProductsRouter()
    await router.push('/products')
    await router.isReady()

    const authStore = useAuthStore()
    await authStore.signIn({ email: 'admin@example.com', password: 'Admin123!' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    const notifyErrorSpy = vi.spyOn(notify, 'error').mockImplementation(() => '')
    let capturedSignal: AbortSignal | undefined
    const downloadSpy = vi.spyOn(http, 'download').mockImplementation((_path, opts) => {
      capturedSignal = opts?.signal as AbortSignal | undefined
      return new Promise((_resolve, reject) => {
        capturedSignal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'))
        })
      })
    })

    const wrapper = mount(ProductsListView, {
      attachTo: document.body,
      global: { plugins: [router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })

    await waitForUi()
    const importTrigger = wrapper.findAll('button').find((b) => b.text().includes(m.actions_import()))
    expect(importTrigger).toBeDefined()
    await importTrigger!.trigger('click')
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')!
    const templateBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(m.table_import_download_xlsx_template()),
    )!
    templateBtn.click()
    await flushPromises()

    expect(downloadSpy).toHaveBeenCalledTimes(1)
    expect(capturedSignal?.aborted).toBe(false)

    wrapper.unmount()
    await flushPromises()

    expect(capturedSignal?.aborted).toBe(true)
    expect(notifyErrorSpy).not.toHaveBeenCalled()
  })
})
