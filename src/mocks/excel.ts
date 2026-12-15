import { buildXlsxBlob, XLSX_MIME } from '@/lib/excel'

export { buildXlsxBlob as buildTabularExportBlob, XLSX_MIME }

export interface ParsedTabularRow {
  rowNumber: number
  values: Record<string, string>
}

export interface ParsedTabularSheet {
  headers: string[]
  rows: ParsedTabularRow[]
}

function normalizeCellText(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  if (raw instanceof Date) return raw.toISOString()
  return String(raw).trim()
}

/**
 * 解析上传的 `.xlsx` 文件，保留真实原始行号并返回按键名索引的数据行。
 */
export async function parseTabularUploadFile(file: File): Promise<ParsedTabularSheet> {
  const { readSheet } = await import('read-excel-file/browser')
  const buffer = await file.arrayBuffer()
  const rawRows = await readSheet(buffer)
  const matrix = rawRows.map((row) => row.map(normalizeCellText))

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
