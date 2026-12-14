import Papa from 'papaparse'
import { triggerBlobDownload } from './download'

const FORMULA_PREFIX_RE = /^[\t\r\n ]*[=+\-@]|^[\t\r]/
const NUMERIC_STRING_RE = /^-?\d+(?:\.\d+)?$/

/** 中和可能触发电子表格公式注入（Formula Injection）的前缀字符串（豁免纯数字负数） */
export function neutralizeFormulaCell(raw: string): string {
  return FORMULA_PREFIX_RE.test(raw) && !NUMERIC_STRING_RE.test(raw.trim()) ? `'${raw}` : raw
}

function normalizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  return neutralizeFormulaCell(String(value))
}

/** 转义单个 CSV 单元格并防御电子表格公式注入（Formula Injection） */
export function escapeCsvCell(value: unknown): string {
  return Papa.unparse([[normalizeCsvCell(value)]], { header: false })
}

/** 将二维表数据序列化为带 UTF-8 BOM 的 RFC 4180 CSV 字符串（含公式注入防御） */
export function serializeCsvRows(rows: readonly (readonly unknown[])[]): string {
  const safeRows = rows.map((row) => row.map(normalizeCsvCell))
  return `\uFEFF${Papa.unparse(safeRows, { header: false, newline: '\r\n' })}`
}

/** 解析带/不带 UTF-8 BOM 的 CSV 文本为二维字符串矩阵 */
export function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '')
  if (!clean.trim()) return []
  return Papa.parse<string[]>(clean, { skipEmptyLines: false }).data
}

/** 触发浏览器下载 UTF-8 BOM CSV 文件 */
export function downloadCsvText(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`)
}
