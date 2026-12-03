import type { CellObject } from 'write-excel-file/browser'
import type { TableExportFormat } from '@/components/table/transfer/types'
import { escapeCsvCell, neutralizeFormulaCell } from '@/lib/csv'

export interface TabularColumnDef {
  key: string
  label: string
}

export interface ParsedTabularRow {
  rowNumber: number
  values: Record<string, string>
}

export interface ParsedTabularSheet {
  headers: string[]
  rows: ParsedTabularRow[]
}

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
export const CSV_MIME = 'text/csv;charset=utf-8'

function toXlsxCell(raw: unknown): CellObject {
  if (raw === null || raw === undefined) {
    return { value: '', type: String }
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return { value: raw, type: Number }
  }
  if (typeof raw === 'boolean') {
    return { value: raw, type: Boolean }
  }
  if (raw instanceof Date) {
    return { value: raw.toISOString(), type: String }
  }
  return { value: neutralizeFormulaCell(String(raw)), type: String }
}

/**
 * 在 Mock 层按导出格式生成真实的 `.xlsx` 二进制流或 UTF-8 BOM `.csv` 文件。
 */
export async function buildTabularExportBlob(options: {
  format: TableExportFormat
  sheetName: string
  columns: readonly TabularColumnDef[]
  rows: readonly Record<string, unknown>[]
}): Promise<Blob> {
  const { format, sheetName, columns, rows } = options

  if (format === 'csv') {
    const headerLine = columns.map((col) => escapeCsvCell(col.label)).join(',')
    const bodyLines = rows.map((row) => columns.map((col) => escapeCsvCell(row[col.key])).join(','))
    const csvContent = `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`
    return new Blob([csvContent], { type: CSV_MIME })
  }

  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const sheetData = [
    columns.map((col): CellObject => ({
      value: neutralizeFormulaCell(col.label),
      type: String,
      fontWeight: 'bold',
    })),
    ...rows.map((row) => columns.map((col) => toXlsxCell(row[col.key]))),
  ]

  const safeSheetName = sheetName.replace(/[\\/?*[\]:]/g, '_').slice(0, 31) || 'Sheet1'
  return writeXlsxFile(sheetData, { sheet: safeSheetName }).toBlob()
}

function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentCell = ''
  let inQuotes = false

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          currentCell += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        currentCell += ch
      }
      continue
    }

    if (ch === '"' && currentCell.length === 0) {
      inQuotes = true
    } else if (ch === ',') {
      currentRow.push(currentCell)
      currentCell = ''
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1
      currentRow.push(currentCell)
      rows.push(currentRow)
      currentRow = []
      currentCell = ''
    } else if (ch === '\n') {
      currentRow.push(currentCell)
      rows.push(currentRow)
      currentRow = []
      currentCell = ''
    } else {
      currentCell += ch
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell)
    rows.push(currentRow)
  }

  return rows
}

function normalizeCellText(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  if (raw instanceof Date) return raw.toISOString()
  return String(raw).trim()
}

/**
 * 解析上传的 `.xlsx` 或 `.csv` 文件，保留真实原始行号并返回按键名索引的数据行。
 */
export async function parseTabularUploadFile(file: File): Promise<ParsedTabularSheet> {
  let matrix: string[][]
  if (file.name.toLowerCase().endsWith('.csv')) {
    const text = await file.text()
    matrix = parseCsvMatrix(text).map((row) => row.map((cell) => cell.trim()))
  } else {
    const { readSheet } = await import('read-excel-file/browser')
    const buffer = await file.arrayBuffer()
    const rawRows = await readSheet(buffer)
    matrix = rawRows.map((row) => row.map(normalizeCellText))
  }

  if (matrix.length === 0) {
    return { headers: [], rows: [] }
  }

  const rawHeaders = matrix[0] ?? []
  const headerIndexPairs: Array<{ index: number; name: string }> = []
  const usedNames = new Set<string>()

  rawHeaders.forEach((cell, index) => {
    const trimmed = cell.trim()
    if (!trimmed || usedNames.has(trimmed)) return
    usedNames.add(trimmed)
    headerIndexPairs.push({ index, name: trimmed })
  })

  const headers = headerIndexPairs.map((pair) => pair.name)
  const rows: ParsedTabularRow[] = []

  for (let rowIdx = 1; rowIdx < matrix.length; rowIdx += 1) {
    const line = matrix[rowIdx] ?? []
    const values: Record<string, string> = {}
    let hasValue = false
    for (const pair of headerIndexPairs) {
      const value = (line[pair.index] ?? '').trim()
      if (value.length > 0) hasValue = true
      values[pair.name] = value
    }
    if (hasValue) {
      rows.push({
        rowNumber: rowIdx + 1,
        values,
      })
    }
  }

  return { headers, rows }
}

function normalizeAlias(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s_*()（）[\]\-:：]/g, '')
    .trim()
}

/**
 * 基于目标字段与别名为上传文件的表头生成智能预映射结果。
 */
export function buildSuggestedMapping(
  fields: readonly { key: string; aliases: readonly string[] }[],
  headers: readonly string[],
): Record<string, string | null> {
  const headerByNormalized = new Map<string, string>()
  for (const header of headers) {
    headerByNormalized.set(normalizeAlias(header), header)
  }

  const result: Record<string, string | null> = {}
  const usedHeaders = new Set<string>()

  for (const field of fields) {
    const candidates = [field.key, ...field.aliases]
    let matched: string | null = null
    for (const candidate of candidates) {
      const found = headerByNormalized.get(normalizeAlias(candidate))
      if (found && !usedHeaders.has(found)) {
        matched = found
        usedHeaders.add(found)
        break
      }
    }
    result[field.key] = matched
  }

  return result
}
