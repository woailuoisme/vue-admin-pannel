import { http, HttpResponse } from 'msw'
import { z } from 'zod'
import type { TableExportFormat, TableImportMode } from '@/components/table/transfer/types'
import type { FilterValue } from '@/lib/api-types'
import { buildQueryString } from '@/lib/query-params'
import {
  categoriesCollection,
  ensureSeeded,
  onMockDatabaseReset,
  orderItemsCollection,
  ordersCollection,
  productsCollection,
  usersCollection,
} from '../db'
import {
  buildSuggestedMapping,
  buildTabularExportBlob,
  CSV_MIME,
  parseTabularUploadFile,
  XLSX_MIME,
  type ParsedTabularRow,
} from '../excel'
import {
  errorResponse,
  handleQueryError,
  jsonResponse,
  requireAdmin,
  requireAuth,
  withIdempotency,
} from '../middleware'
import { executeQueryUnpaged, type QueryEngineConfig } from '../query-engine'
import { listShowcaseServices } from '../showcase/db'

const exportBodySchema = z.object({
  format: z.enum(['xlsx', 'csv']).default('xlsx'),
  scope: z.enum(['filtered', 'selected', 'all']).default('filtered'),
  ids: z.array(z.string()).optional(),
  search: z.string().optional(),
  filters: z.record(z.string(), z.unknown()).optional(),
  sorting: z
    .array(
      z.object({
        id: z.string(),
        desc: z.boolean(),
      }),
    )
    .optional(),
  columns: z
    .array(
      z.object({
        key: z.string().trim().min(1),
        label: z.string().trim().min(1),
      }),
    )
    .min(1, '请至少选择 1 个导出列'),
})

const importActionBodySchema = z.object({
  fileToken: z.string().min(1),
  mapping: z.record(z.string(), z.string().nullable()),
  mode: z.enum(['upsert', 'create']).default('upsert'),
})

interface InspectedFileEntry {
  filename: string
  headers: string[]
  rows: ParsedTabularRow[]
}

interface NormalizedProductEntry {
  rowNumber: number
  rawRow: Record<string, string>
  payload: {
    sku: string
    name: string
    categoryId: string
    priceCents: number
    stock: number
    status: 'draft' | 'active' | 'archived'
    description: string | null
  }
  existingId: string | null
}

interface FailedImportRow {
  row: number
  column?: string
  field?: string
  message: string
  rawRow: Record<string, string>
}

interface MockImportJobState {
  jobId: string
  userId: string
  status: 'queued' | 'processing' | 'completed' | 'failed'
  total: number
  processed: number
  created: number
  updated: number
  failed: number
  pollCount: number
  advancing: boolean
  headers: string[]
  pendingEntries: NormalizedProductEntry[]
  failedRows: FailedImportRow[]
  failureReportFilename: string | null
  errorMessage: string | null
}

const inspectedFilesMap = new Map<string, InspectedFileEntry>()
const importJobsMap = new Map<string, MockImportJobState>()

export function resetImportMockState(): void {
  inspectedFilesMap.clear()
  importJobsMap.clear()
}

onMockDatabaseReset(resetImportMockState)

const PRODUCT_IMPORT_FIELDS = [
  { key: 'sku', aliases: ['SKU', '编码', '货号', '产品编码', 'product_sku', 'code'] },
  { key: 'name', aliases: ['商品名称', '产品名称', '名称', 'name', 'title'] },
  { key: 'category', aliases: ['产品分类', '分类', '类目', '分类ID', 'category', 'categoryName', 'categoryId'] },
  { key: 'priceYuan', aliases: ['售价(元)', '售价（元）', '售价', '单价', '价格', 'price', 'priceYuan'] },
  { key: 'stock', aliases: ['库存', '可用库存', '库存数量', 'stock', 'inventory'] },
  { key: 'status', aliases: ['状态', '上架状态', 'status'] },
  { key: 'description', aliases: ['商品描述', '产品描述', '描述', '备注', 'description'] },
] as const

const PRODUCT_STATUS_ALIASES: Record<string, 'draft' | 'active' | 'archived'> = {
  draft: 'draft',
  草稿: 'draft',
  active: 'active',
  上架: 'active',
  已上架: 'active',
  在售: 'active',
  启用: 'active',
  archived: 'archived',
  已归档: 'archived',
  归档: 'archived',
  下架: 'archived',
}

function validationError(message: string, errors: Record<string, string[]>, request: Request): Response {
  return jsonResponse(
    {
      code: 'VALIDATION_FAILED',
      message,
      errors,
    },
    422,
    request,
  )
}

async function buildBinaryDownloadResponse(
  blob: Blob,
  filename: string,
  format: TableExportFormat,
  request: Request,
): Promise<Response> {
  const mime = format === 'xlsx' ? XLSX_MIME : CSV_MIME
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID()
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return new HttpResponse(bytes, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'x-request-id': requestId,
    },
  })
}

function buildFilterUrl(baseUrl: string, body: z.infer<typeof exportBodySchema>): URL {
  const sortList = body.sorting?.map((s) => `${s.desc ? '-' : ''}${s.id}`)
  if (body.scope !== 'filtered') {
    return new URL(`${baseUrl}${buildQueryString(sortList?.length ? { sort: sortList } : undefined)}`)
  }
  const qs = buildQueryString({
    search: body.search,
    filter: body.filters as Record<string, FilterValue> | undefined,
    sort: sortList?.length ? sortList : undefined,
  })
  return new URL(`${baseUrl}${qs}`)
}

function createMockExportHandler<T extends Record<string, unknown>>(config: {
  path: string
  sheetName: string
  filePrefix: string
  requireAuthCheck?: boolean
  getRecords: () => T[]
  queryConfig: QueryEngineConfig<T>
  formatCell?: (row: T, columnKey: string) => unknown
}) {
  return http.post(config.path, async ({ request }) => {
    if (config.requireAuthCheck !== false) {
      const auth = await requireAuth(request)
      if (auth instanceof Response) return auth
    } else {
      await ensureSeeded()
    }

    let rawJson: unknown
    try {
      rawJson = await request.json()
    } catch {
      return errorResponse(400, 'BAD_REQUEST', '导出参数必须为合法 JSON', request)
    }

    const parsed = exportBodySchema.safeParse(rawJson)
    if (!parsed.success) {
      return validationError('导出配置校验失败', { columns: ['请至少选择 1 个导出列'] }, request)
    }

    const body = parsed.data
    try {
      const baseRecords = config.getRecords()
      const candidates =
        body.scope === 'selected'
          ? baseRecords.filter((item) => new Set(body.ids ?? []).has(String(item.id ?? '')))
          : baseRecords
      const rows = executeQueryUnpaged(candidates, buildFilterUrl(request.url, body), config.queryConfig)

      const exportRows = rows.map((row) => {
        const mapped: Record<string, unknown> = {}
        for (const col of body.columns) {
          mapped[col.key] = config.formatCell ? config.formatCell(row, col.key) : row[col.key]
        }
        return mapped
      })

      const blob = await buildTabularExportBlob({
        format: body.format,
        sheetName: config.sheetName,
        columns: body.columns,
        rows: exportRows,
      })

      const stamp = new Date().toISOString().slice(0, 10)
      return await buildBinaryDownloadResponse(
        blob,
        `${config.filePrefix}-${stamp}.${body.format}`,
        body.format,
        request,
      )
    } catch (error) {
      return handleQueryError(error, request)
    }
  })
}

function validateAndNormalizeProductRows(
  rows: readonly ParsedTabularRow[],
  mapping: Record<string, string | null>,
  mode: TableImportMode,
) {
  const categories = categoriesCollection.all()
  const categoryLookup = new Map<string, string>()
  for (const cat of categories) {
    categoryLookup.set(cat.id.toLowerCase(), cat.id)
    categoryLookup.set(cat.slug.toLowerCase(), cat.id)
    categoryLookup.set(cat.name.trim().toLowerCase(), cat.id)
  }

  const existingBySku = new Map(productsCollection.all().map((p) => [p.sku.toUpperCase(), p.id]))
  const seenSkus = new Set<string>()

  const validEntries: NormalizedProductEntry[] = []
  const failedRows: FailedImportRow[] = []
  const previewRows: Record<string, unknown>[] = []

  for (const parsedRow of rows) {
    const { rowNumber, values: rawRow } = parsedRow
    const getValue = (fieldKey: string): string => {
      const colHeader = mapping[fieldKey]
      return colHeader ? (rawRow[colHeader] ?? '').trim() : ''
    }
    const pushError = (field: string, message: string) => {
      failedRows.push({
        row: rowNumber,
        field,
        column: mapping[field] ?? field,
        message,
        rawRow,
      })
    }

    const skuRaw = getValue('sku').toUpperCase()
    if (!skuRaw || skuRaw.length < 2 || skuRaw.length > 40 || !/^[A-Z0-9-]+$/.test(skuRaw)) {
      pushError('sku', 'SKU 格式无效（需 2-40 位大写字母、数字或短横线）')
      continue
    }
    if (seenSkus.has(skuRaw)) {
      pushError('sku', `文件内 SKU "${skuRaw}" 重复`)
      continue
    }
    seenSkus.add(skuRaw)

    const existingId = existingBySku.get(skuRaw) ?? null
    if (mode === 'create' && existingId) {
      pushError('sku', `SKU "${skuRaw}" 已存在（仅新增模式下不可重复）`)
      continue
    }

    const name = getValue('name')
    if (!name || name.length > 100) {
      pushError('name', '商品名称不能为空且不超过 100 字符')
      continue
    }

    const categoryRaw = getValue('category')
    const categoryId = categoryLookup.get(categoryRaw.toLowerCase())
    if (!categoryId) {
      pushError('category', `未匹配到产品分类 "${categoryRaw || '空'}"`)
      continue
    }

    const priceRaw = getValue('priceYuan').replace(/[,¥￥$\s]/g, '')
    const priceYuan = Number(priceRaw)
    if (!priceRaw || !Number.isFinite(priceYuan) || priceYuan < 0) {
      pushError('priceYuan', `售价 "${getValue('priceYuan')}" 必须为非负数值`)
      continue
    }
    const priceCents = Math.round(priceYuan * 100)

    const stockRaw = getValue('stock')
    if (!/^\d+$/.test(stockRaw)) {
      pushError('stock', `库存 "${stockRaw}" 必须为非负整数`)
      continue
    }
    const stock = Number(stockRaw)

    const statusRaw = getValue('status')
    const status = statusRaw
      ? (PRODUCT_STATUS_ALIASES[statusRaw.toLowerCase()] ?? PRODUCT_STATUS_ALIASES[statusRaw])
      : 'draft'
    if (!status) {
      pushError('status', `非法状态 "${statusRaw}"（支持 draft / active / archived）`)
      continue
    }

    const descriptionRaw = getValue('description')
    validEntries.push({
      rowNumber,
      rawRow,
      existingId,
      payload: {
        sku: skuRaw,
        name,
        categoryId,
        priceCents,
        stock,
        status,
        description: descriptionRaw || null,
      },
    })
    previewRows.push({
      sku: skuRaw,
      name,
      category: categoryRaw,
      priceYuan: (priceCents / 100).toFixed(2),
      stock,
      status,
    })
  }

  return {
    validEntries,
    failedRows,
    previewRows,
  }
}

function indexOfBytes(haystack: Uint8Array, needle: Uint8Array, fromIndex = 0): number {
  if (needle.length === 0 || haystack.length < needle.length) return -1
  outer: for (let i = fromIndex; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) continue outer
    }
    return i
  }
  return -1
}

function extractFilenameFromHeader(headerText: string): string {
  const utf8 = /filename\*\s*=\s*UTF-8''([^;\r\n]+)/i.exec(headerText)
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim())
    } catch {
      return utf8[1].trim()
    }
  }
  const basic = /filename\s*=\s*"([^"\r\n]+)"/i.exec(headerText)
  return basic?.[1]?.trim() || 'import.xlsx'
}

async function extractUploadedFile(request: Request): Promise<File | null> {
  try {
    const formData = await request.clone().formData()
    const entry = formData.get('file')
    if (entry && typeof entry !== 'string') {
      return entry
    }
  } catch {
    // Fallback for jsdom/undici streams where Request.formData() cannot decode cross-realm payloads
  }

  const contentType = request.headers.get('content-type') ?? ''
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType)
  const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2]
  const bytes = new Uint8Array(await request.arrayBuffer())
  if (!boundary || bytes.length === 0) {
    return null
  }

  const encoder = new TextEncoder()
  const decoder = new TextDecoder()
  const boundaryBytes = encoder.encode(`--${boundary}`)
  const crlfPair = new Uint8Array([13, 10, 13, 10])
  const nextBoundaryMarker = encoder.encode(`\r\n--${boundary}`)

  let searchAt = 0
  while (searchAt < bytes.length) {
    const partStart = indexOfBytes(bytes, boundaryBytes, searchAt)
    if (partStart < 0) break

    const headerStart = partStart + boundaryBytes.length
    if (bytes[headerStart] === 45 && bytes[headerStart + 1] === 45) break // "--" closing boundary

    const headerEnd = indexOfBytes(bytes, crlfPair, headerStart)
    if (headerEnd < 0) break

    const headerText = decoder.decode(bytes.subarray(headerStart, headerEnd))
    const payloadStart = headerEnd + 4
    const partEnd = indexOfBytes(bytes, nextBoundaryMarker, payloadStart)
    if (partEnd < 0) break

    if (/Content-Disposition:[^\r\n]*\bname="file"/i.test(headerText)) {
      const mimeMatch = /Content-Type:\s*([^\r\n]+)/i.exec(headerText)
      const fileBytes = bytes.slice(payloadStart, partEnd)
      return new File([fileBytes], extractFilenameFromHeader(headerText), {
        type: mimeMatch?.[1]?.trim() || 'application/octet-stream',
      })
    }

    searchAt = partEnd + 2
  }

  return null
}

async function parseImportActionContext(request: Request) {
  const auth = await requireAuth(request)
  if (auth instanceof Response) return { response: auth }
  const forbidden = requireAdmin(auth.user, request)
  if (forbidden) return { response: forbidden }

  let rawJson: unknown
  try {
    rawJson = await request.json()
  } catch {
    return { response: errorResponse(400, 'BAD_REQUEST', '请求体必须为合法 JSON', request) }
  }

  const parsedBody = importActionBodySchema.safeParse(rawJson)
  if (!parsedBody.success) {
    return { response: validationError('导入参数校验失败', { mapping: ['导入参数格式不正确'] }, request) }
  }

  const fileEntry = inspectedFilesMap.get(parsedBody.data.fileToken)
  if (!fileEntry) {
    return { response: errorResponse(404, 'NOT_FOUND', '上传文件已过期，请重新上传', request) }
  }

  return {
    auth,
    body: parsedBody.data,
    fileEntry,
  }
}

export const tableTransferHandlers = [
  createMockExportHandler({
    path: '/v1/products/export',
    sheetName: 'Products',
    filePrefix: 'products',
    getRecords: () => {
      const categoryMap = new Map(categoriesCollection.all().map((c) => [c.id, c.name]))
      return productsCollection
        .all()
        .map((p) => Object.assign({}, p, { categoryName: categoryMap.get(p.categoryId) ?? '未分类' }))
    },
    queryConfig: {
      resourceName: 'products',
      filterableFields: {
        status: 'exact',
        categoryId: 'exact',
        priceCents: 'number',
        stock: 'number',
        sku: 'text',
        name: 'text',
        createdAt: 'date',
      },
      sortableFields: ['priceCents', 'stock', 'name', 'createdAt', 'updatedAt'],
      searchableFields: ['name', 'sku', 'description'],
      defaultSort: '-createdAt',
    },
    formatCell: (row, key) => (key === 'priceCents' ? (row.priceCents / 100).toFixed(2) : row[key as keyof typeof row]),
  }),

  createMockExportHandler({
    path: '/v1/categories/export',
    sheetName: 'Categories',
    filePrefix: 'categories',
    getRecords: () => {
      const all = categoriesCollection.all()
      const nameById = new Map(all.map((c) => [c.id, c.name]))
      const countByCategory = new Map<string, number>()
      for (const product of productsCollection.all()) {
        countByCategory.set(product.categoryId, (countByCategory.get(product.categoryId) ?? 0) + 1)
      }
      return all.map((c) =>
        Object.assign({}, c, {
          parentName: c.parentId ? (nameById.get(c.parentId) ?? null) : null,
          productCount: countByCategory.get(c.id) ?? 0,
        }),
      )
    },
    queryConfig: {
      resourceName: 'categories',
      filterableFields: {
        isActive: 'boolean',
        parentId: 'exact',
        productCount: 'number',
        name: 'text',
        slug: 'text',
      },
      sortableFields: ['sortOrder', 'name', 'createdAt', 'updatedAt', 'productCount'],
      searchableFields: ['name', 'slug', 'description'],
      defaultSort: 'sortOrder,name',
    },
  }),

  createMockExportHandler({
    path: '/v1/users/export',
    sheetName: 'Users',
    filePrefix: 'users',
    getRecords: () =>
      usersCollection.all().map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        emailVerified: u.emailVerified,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      })),
    queryConfig: {
      resourceName: 'users',
      filterableFields: {
        role: 'exact',
        status: 'exact',
        emailVerified: 'boolean',
        name: 'text',
        email: 'text',
        lastLoginAt: 'date',
        createdAt: 'date',
      },
      sortableFields: ['createdAt', 'lastLoginAt', 'name', 'email'],
      searchableFields: ['name', 'email'],
      defaultSort: '-createdAt',
    },
  }),

  createMockExportHandler({
    path: '/v1/orders/export',
    sheetName: 'Orders',
    filePrefix: 'orders',
    getRecords: () => {
      const userMap = new Map(usersCollection.all().map((u) => [u.id, u]))
      const itemCountMap = new Map<string, number>()
      for (const item of orderItemsCollection.all()) {
        itemCountMap.set(item.orderId, (itemCountMap.get(item.orderId) ?? 0) + 1)
      }
      return ordersCollection.all().map((o) => {
        const customer = userMap.get(o.userId)
        return Object.assign({}, o, {
          customerName: customer?.name ?? '未知客户',
          customerEmail: customer?.email ?? '',
          itemCount: itemCountMap.get(o.id) ?? o.itemCount,
        })
      })
    },
    queryConfig: {
      resourceName: 'orders',
      filterableFields: {
        status: 'exact',
        userId: 'exact',
        orderNo: 'text',
        customerName: 'text',
        notes: 'text',
        itemCount: 'number',
        totalCents: 'number',
        createdAt: 'date',
      },
      sortableFields: ['createdAt', 'updatedAt', 'totalCents', 'orderNo'],
      searchableFields: ['orderNo', 'shippingAddress', 'customerName', 'customerEmail', 'notes'],
      defaultSort: '-createdAt',
    },
    formatCell: (row, key) => {
      if (key === 'totalCents') return (row.totalCents / 100).toFixed(2)
      if (key === 'customerName')
        return row.customerEmail ? `${row.customerName} (${row.customerEmail})` : row.customerName
      return row[key as keyof typeof row]
    },
  }),

  createMockExportHandler({
    path: '/v1/showcase/services/export',
    sheetName: 'ShowcaseServices',
    filePrefix: 'showcase-services',
    requireAuthCheck: false,
    getRecords: () => listShowcaseServices(),
    queryConfig: {
      resourceName: 'showcase-services',
      filterableFields: {
        category: 'exact',
        status: 'exact',
        enabled: 'boolean',
        region: 'exact',
        code: 'text',
        name: 'text',
        latencyMs: 'number',
        capacityPct: 'number',
        updatedAt: 'date',
      },
      sortableFields: ['code', 'name', 'latencyMs', 'capacityPct', 'updatedAt', 'weightOrder'],
      searchableFields: ['code', 'name', 'ownerEmail', 'region'],
      defaultSort: '-updatedAt',
    },
    formatCell: (row, key) =>
      key === 'monthlyCostCents' ? (row.monthlyCostCents / 100).toFixed(2) : row[key as keyof typeof row],
  }),

  http.get('/v1/products/import/template', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const url = new URL(request.url)
    const format: TableExportFormat = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx'
    const firstCategoryName = categoriesCollection.all()[0]?.name ?? '智能硬件'

    const columns = [
      { key: 'sku', label: 'SKU' },
      { key: 'name', label: '商品名称' },
      { key: 'category', label: '产品分类' },
      { key: 'priceYuan', label: '售价(元)' },
      { key: 'stock', label: '库存' },
      { key: 'status', label: '状态' },
      { key: 'description', label: '商品描述' },
    ]
    const sampleRows = [
      {
        sku: 'PRD-IMP-001',
        name: '工业级边缘网关 Pro',
        category: firstCategoryName,
        priceYuan: '1299.00',
        stock: 40,
        status: 'active',
        description: '示例行：按 SKU 存在则更新，不存在则新建',
      },
      {
        sku: 'PRD-IMP-002',
        name: '智能温湿度传感器 Mini',
        category: firstCategoryName,
        priceYuan: '199.50',
        stock: 120,
        status: 'draft',
        description: '示例行：支持 active / draft / archived',
      },
    ]

    const blob = await buildTabularExportBlob({
      format,
      sheetName: 'ProductTemplate',
      columns,
      rows: sampleRows,
    })
    return await buildBinaryDownloadResponse(blob, `products-import-template.${format}`, format, request)
  }),

  http.post('/v1/products/import/inspect', async ({ request }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth
    const forbidden = requireAdmin(auth.user, request)
    if (forbidden) return forbidden

    const file = await extractUploadedFile(request)
    if (!file) {
      return validationError('未检测到上传文件', { file: ['请上传 .xlsx 或 .csv 文件'] }, request)
    }

    const fileName = file.name || 'import.xlsx'
    try {
      const parsed = await parseTabularUploadFile(file)
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        return validationError('文件中未解析到有效表头或数据行', { file: ['文件表头或数据行为空'] }, request)
      }

      const fileToken = `impf_${crypto.randomUUID().slice(0, 12)}`
      inspectedFilesMap.set(fileToken, {
        filename: fileName,
        headers: parsed.headers,
        rows: parsed.rows,
      })

      return jsonResponse(
        {
          fileToken,
          filename: fileName,
          fileSize: file.size,
          totalRows: parsed.rows.length,
          headers: parsed.headers,
          sampleRows: parsed.rows.slice(0, 3).map((item) => item.values),
          suggestedMapping: buildSuggestedMapping(PRODUCT_IMPORT_FIELDS, parsed.headers),
        },
        200,
        request,
      )
    } catch {
      return validationError(
        '文件解析失败，请检查是否为有效的 .xlsx 或 .csv 文件',
        { file: ['无法识别的文件结构'] },
        request,
      )
    }
  }),

  http.post('/v1/products/import/dry-run', async ({ request }) => {
    const parsed = await parseImportActionContext(request)
    if ('response' in parsed) return parsed.response

    const { validEntries, failedRows, previewRows } = validateAndNormalizeProductRows(
      parsed.fileEntry.rows,
      parsed.body.mapping,
      parsed.body.mode,
    )

    return jsonResponse(
      {
        validCount: validEntries.length,
        errorCount: failedRows.length,
        previewRows: previewRows.slice(0, 8),
        errors: failedRows.map(({ row, column, field, message }) => ({ row, column, field, message })),
      },
      200,
      request,
    )
  }),

  http.post('/v1/products/import', async ({ request }) => {
    const parsed = await parseImportActionContext(request)
    if ('response' in parsed) return parsed.response

    return withIdempotency(request, parsed.auth.user.id, async () => {
      const { validEntries, failedRows } = validateAndNormalizeProductRows(
        parsed.fileEntry.rows,
        parsed.body.mapping,
        parsed.body.mode,
      )

      const jobId = `impjob_${crypto.randomUUID().slice(0, 10)}`
      importJobsMap.set(jobId, {
        jobId,
        userId: parsed.auth.user.id,
        status: 'processing',
        total: validEntries.length + failedRows.length,
        processed: 0,
        created: 0,
        updated: 0,
        failed: failedRows.length,
        pollCount: 0,
        advancing: false,
        headers: parsed.fileEntry.headers,
        pendingEntries: [...validEntries],
        failedRows: [...failedRows],
        failureReportFilename: failedRows.length > 0 ? `products-import-failures-${jobId}.xlsx` : null,
        errorMessage: null,
      })

      return {
        status: 202,
        body: { jobId },
      }
    })
  }),

  http.get('/v1/import-jobs/:jobId', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    const job = importJobsMap.get(String(params.jobId))
    if (!job || job.userId !== auth.user.id) {
      return errorResponse(404, 'NOT_FOUND', '导入任务不存在', request)
    }

    if (job.status === 'processing' && !job.advancing) {
      job.advancing = true
      try {
        job.pollCount += 1
        const takeCount = job.pollCount === 1 ? Math.floor(job.pendingEntries.length / 2) : job.pendingEntries.length
        const batch = job.pendingEntries.splice(0, takeCount)
        const now = new Date().toISOString()

        await Promise.all(
          batch.map(async (entry) => {
            const existing = entry.existingId
              ? productsCollection.findFirst((q) => q.where({ id: entry.existingId! }))
              : productsCollection.findFirst((q) => q.where({ sku: entry.payload.sku }))

            if (existing) {
              await productsCollection.update((q) => q.where({ id: existing.id }), {
                data(draft) {
                  draft.sku = entry.payload.sku
                  draft.name = entry.payload.name
                  draft.categoryId = entry.payload.categoryId
                  draft.priceCents = entry.payload.priceCents
                  draft.stock = entry.payload.stock
                  draft.status = entry.payload.status
                  draft.description = entry.payload.description
                  draft.updatedAt = now
                },
              })
              job.updated += 1
            } else {
              await productsCollection.create({
                id: `prd_${crypto.randomUUID().slice(0, 8)}`,
                ...entry.payload,
                createdAt: now,
                updatedAt: now,
              })
              job.created += 1
            }
            job.processed += 1
          }),
        )

        if (job.pendingEntries.length === 0) {
          job.processed = job.total
          job.status = 'completed'
        }
      } finally {
        job.advancing = false
      }
    }

    return jsonResponse(
      {
        jobId: job.jobId,
        status: job.status,
        total: job.total,
        processed: job.processed,
        created: job.created,
        updated: job.updated,
        failed: job.failed,
        failureReportFilename: job.failureReportFilename,
        errorMessage: job.errorMessage,
      },
      200,
      request,
    )
  }),

  http.get('/v1/import-jobs/:jobId/failures', async ({ request, params }) => {
    const auth = await requireAuth(request)
    if (auth instanceof Response) return auth

    const job = importJobsMap.get(String(params.jobId))
    if (!job || job.userId !== auth.user.id) {
      return errorResponse(404, 'NOT_FOUND', '导入任务不存在', request)
    }

    const url = new URL(request.url)
    const format: TableExportFormat = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx'

    const columns = [
      { key: '__row', label: '原文件行号' },
      ...job.headers.map((header) => ({ key: header, label: header })),
      { key: '__error', label: '失败原因' },
    ]
    const rows = job.failedRows.map((item) => ({
      __row: item.row,
      ...item.rawRow,
      __error: item.message,
    }))

    const blob = await buildTabularExportBlob({
      format,
      sheetName: 'ImportFailures',
      columns,
      rows,
    })

    return await buildBinaryDownloadResponse(blob, `products-import-failures-${job.jobId}.${format}`, format, request)
  }),
]
