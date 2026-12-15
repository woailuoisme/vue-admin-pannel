import type { CellObject } from 'write-excel-file/browser'
import { triggerBlobDownload } from './download'

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const FORMULA_PREFIX_RE = /^[\t\r\n ]*[=+\-@]|^[\t\r]/
const NUMERIC_STRING_RE = /^-?\d+(?:\.\d+)?$/

interface ExcelColumnDef {
  key: string
  label: string
}

interface BuildXlsxBlobOptions {
  sheetName: string
  columns: readonly ExcelColumnDef[]
  rows: readonly Record<string, unknown>[]
}

/** 中和可能触发电子表格公式注入（Formula Injection）的前缀字符串（豁免纯数字负数） */
export function neutralizeFormulaCell(raw: string): string {
  return FORMULA_PREFIX_RE.test(raw) && !NUMERIC_STRING_RE.test(raw.trim()) ? `'${raw}` : raw
}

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

/** 将列定义与二维数据生成带公式注入防御的 `.xlsx` 二进制文件 Blob */
export async function buildXlsxBlob(options: BuildXlsxBlobOptions): Promise<Blob> {
  const { sheetName, columns, rows } = options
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

/** 生成并触发浏览器下载 `.xlsx` 文件 */
export async function downloadXlsxRows(filename: string, options: BuildXlsxBlobOptions): Promise<void> {
  const blob = await buildXlsxBlob(options)
  const safeName = filename.toLowerCase().endsWith('.xlsx') ? filename : `${filename}.xlsx`
  triggerBlobDownload(blob, safeName)
}
