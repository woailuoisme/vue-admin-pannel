import type { FilterValue } from '@/lib/api-types'

export type TableExportFormat = 'xlsx' | 'csv'
export type TableExportScope = 'filtered' | 'selected' | 'all'
export type TableImportMode = 'upsert' | 'create'
export type TableImportWizardStep = 'upload' | 'mapping' | 'preview' | 'progress'
export type TableImportJobStatus = 'queued' | 'processing' | 'completed' | 'failed'

export interface TableExportColumnItem {
  key: string
  label: string
  visible: boolean
}

export interface TableExportColumnOption {
  key: string
  originalLabel: string
  label: string
  selected: boolean
}

export interface TableServerExportPayload {
  format: TableExportFormat
  scope: TableExportScope
  ids?: readonly string[]
  search?: string
  filters?: Record<string, FilterValue>
  sorting?: readonly { id: string; desc: boolean }[]
  columns: readonly { key: string; label: string }[]
}

export interface TableServerExportConfig {
  /** 服务端资源路径（默认沿用表格 `list.resource`，如 `products`、`showcase/services`） */
  resource?: string
  /** 下载文件名基础前缀（默认取 `list.resource`） */
  filename?: string
  formats?: readonly TableExportFormat[]
  canExport?: () => boolean
}

export interface TableImportFieldSpec {
  key: string
  label: () => string
  required?: boolean
  hint?: () => string
}

export interface TableImportInspectResult {
  fileToken: string
  filename: string
  fileSize: number
  totalRows: number
  headers: string[]
  sampleRows: Record<string, string>[]
  suggestedMapping: Record<string, string | null>
}

export interface TableImportValidationError {
  row: number
  column?: string
  field?: string
  message: string
}

export interface TableImportDryRunResult {
  validCount: number
  errorCount: number
  previewRows: Record<string, unknown>[]
  errors: TableImportValidationError[]
}

export interface TableImportJobProgress {
  jobId: string
  status: TableImportJobStatus
  total: number
  processed: number
  created: number
  updated: number
  failed: number
  failureReportFilename?: string | null
  errorMessage?: string | null
}

export interface TableServerImportConfig {
  resource?: string
  fields: readonly TableImportFieldSpec[]
  modes?: readonly TableImportMode[]
  upsertKeyLabel?: () => string
  accept?: readonly string[]
  canImport?: () => boolean
  onCompleted?: (progress: TableImportJobProgress) => void | Promise<void>
}
