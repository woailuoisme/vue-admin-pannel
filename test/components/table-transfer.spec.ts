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
import { i18n } from '@/locales'
import { categoriesCollection, productsCollection, resetMockDatabase } from '@/mocks/db'
import { buildTabularExportBlob, parseTabularUploadFile } from '@/mocks/excel'
import { handlers } from '@/mocks/handlers'
import { resetAuthAndIdempotencyState } from '@/mocks/middleware'
import { caslPlugin, resetAbilityRules } from '@/plugins/casl'
import { useAuthStore } from '@/stores/auth'

const server = setupServer(...handlers)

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
  resetAuthAndIdempotencyState()
  resetAbilityRules()
  await resetMockDatabase()
})

afterEach(() => {
  server.resetHandlers()
  resetAbilityRules()
  localStorage.clear()
  vi.restoreAllMocks()
})

afterAll(() => server.close())

describe('Server-driven table Excel/CSV export & import', () => {
  it('sanitizes filenames/headers, prevents XLSX formula injection, and guards template 403', async () => {
    expect(parseContentDispositionFilename('attachment; filename="../../etc/..passwd.xlsx"')).toBe('passwd.xlsx')
    expect(parseContentDispositionFilename("attachment; filename*=UTF-8''%E4%BA%A7%E5%93%81.xlsx")).toBe('产品.xlsx')

    const multipart = await buildMultipartFilePayload(
      new File(['hello'], 'test.xlsx', { type: 'application/octet-stream\r\nX-Injected: bad' }),
    )
    const multipartHead = new TextDecoder().decode(multipart.body.subarray(0, 180))
    expect(multipartHead).not.toContain('X-Injected: bad')

    const xlsxFormulaBlob = await buildTabularExportBlob({
      format: 'xlsx',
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

  it('exports selected rows from DataTableBulkBar with customized column headers and CSV format', async () => {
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
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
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
        b.textContent?.includes(i18n.global.t('actions.export')),
      )
      expect(bulkExportBtn).toBeDefined()
      bulkExportBtn!.click()
      await flushPromises()

      const dialog = document.body.querySelector('[role="dialog"]')!
      expect(dialog.textContent).toContain(i18n.global.t('table.export.title'))

      // Switch format to CSV and customize first column header label
      const csvToggle = Array.from(dialog.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(i18n.global.t('table.export.formatCsv')),
      )
      expect(csvToggle).toBeDefined()
      csvToggle!.click()
      await flushPromises()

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
        b.textContent?.includes(i18n.global.t('table.export.submit')),
      )
      expect(exportSubmitBtn).toBeDefined()
      exportSubmitBtn!.click()

      await vi.waitFor(() => {
        expect(capturedBlobs).toHaveLength(1)
      })

      const parsed = await parseTabularUploadFile(new File([capturedBlobs[0]!], 'selected.csv'))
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

      // Build CSV with an intentional blank row to verify exact spreadsheet row numbering (#5 vs #4)
      const csvInput = new File(
        [
          [
            'SKU,商品名称,产品分类,售价(元),库存,状态',
            `${existingProduct.sku},已通过表格更新商品名,${validCategory.name},399.00,88,active`,
            '',
            `NEW-XLSX-901,全链路导入新品,${validCategory.slug},520.50,25,active`,
            'BAD-ROW-001,错误分类测试行,不存在分类,-10,5,active',
          ].join('\r\n'),
        ],
        'products-batch.csv',
        { type: 'text/csv' },
      )

      const wrapper = mount(ProductsListView, {
        attachTo: document.body,
        global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
      })

      try {
        await waitForUi()

        const importTrigger = wrapper.findAll('button').find((b) => b.text().includes(i18n.global.t('actions.import')))
        expect(importTrigger).toBeDefined()
        await importTrigger!.trigger('click')
        await flushPromises()

        const dialog = document.body.querySelector('[role="dialog"]')!
        const templateBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(i18n.global.t('table.import.downloadXlsxTemplate')),
        )
        expect(templateBtn).toBeDefined()
        templateBtn!.click()
        await vi.waitFor(() => {
          expect(downloadSpy).toHaveBeenCalledTimes(1)
        })

        const fileInput = dialog.querySelector('input[type="file"]') as HTMLInputElement
        Object.defineProperty(fileInput, 'files', { value: [csvInput], configurable: true })
        fileInput.dispatchEvent(new Event('change', { bubbles: true }))

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain(i18n.global.t('table.import.mappingTargetCol'))
        })

        // Verify create-only mode flags duplicate existing SKU cleanly
        const createOnlyToggle = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(i18n.global.t('table.import.modeCreate')),
        )
        expect(createOnlyToggle).toBeDefined()
        createOnlyToggle!.click()
        await flushPromises()

        const dryRunBtn = Array.from(dialog.querySelectorAll('button')).find(
          (b) => !b.hasAttribute('disabled') && b.textContent?.trim() === i18n.global.t('table.import.runDryRun'),
        )!
        dryRunBtn.click()

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain(i18n.global.t('table.import.previewErrorsTitle'))
        })
        expect(dialog.textContent).toContain('#5')

        // Go back to mapping by clicking the completed step trigger in StepTimeline
        const mappingStepBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(i18n.global.t('table.import.steps.mapping')),
        )
        expect(mappingStepBtn).toBeDefined()
        expect(mappingStepBtn?.hasAttribute('disabled')).toBe(false)
        mappingStepBtn!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
        await flushPromises()
        expect(dialog.textContent).toContain(i18n.global.t('table.import.mappingTargetCol'))

        const upsertToggle = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent?.includes('SKU'))!
        upsertToggle.click()
        await flushPromises()

        Array.from(dialog.querySelectorAll('button'))
          .find(
            (b) => !b.hasAttribute('disabled') && b.textContent?.trim() === i18n.global.t('table.import.runDryRun'),
          )!
          .click()

        await vi.waitFor(() => {
          expect(dialog.textContent).toContain(i18n.global.t('table.import.startImport', { count: 2 }))
        })

        const startBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(i18n.global.t('table.import.startImport', { count: 2 })),
        )!
        startBtn.click()

        await vi.waitFor(
          () => {
            expect(dialog.textContent).toContain(i18n.global.t('table.import.jobCompleted'))
          },
          { timeout: 3000 },
        )

        expect(productsCollection.findFirst((q) => q.where({ sku: 'NEW-XLSX-901' }))?.name).toBe('全链路导入新品')
        expect(productsCollection.findFirst((q) => q.where({ id: existingProduct.id }))?.name).toBe(
          '已通过表格更新商品名',
        )

        const failureReportBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
          b.textContent?.includes(i18n.global.t('table.import.downloadFailureReport')),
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
        const okFile = new File(
          [`SKU,商品名称,产品分类,售价(元),库存\r\nSAFE-ONE,单行商品,${validCategory.slug},99.00,10`],
          'single.csv',
          { type: 'text/csv' },
        )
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
      global: { plugins: [i18n, router, [VueQueryPlugin, { queryClient }], caslPlugin] },
    })

    await waitForUi()
    const importTrigger = wrapper.findAll('button').find((b) => b.text().includes(i18n.global.t('actions.import')))
    expect(importTrigger).toBeDefined()
    await importTrigger!.trigger('click')
    await flushPromises()

    const dialog = document.body.querySelector('[role="dialog"]')!
    const templateBtn = Array.from(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(i18n.global.t('table.import.downloadXlsxTemplate')),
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
