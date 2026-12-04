import { triggerBlobDownload } from './download'

const FORMULA_PREFIX_RE = /^[\t\r\n ]*[=+\-@]|^[\t\r]/
const NUMERIC_STRING_RE = /^-?\d+(?:\.\d+)?$/

/** 中和可能触发电子表格公式注入（Formula Injection）的前缀字符串 */
export function neutralizeFormulaCell(raw: string): string {
  return FORMULA_PREFIX_RE.test(raw) && !NUMERIC_STRING_RE.test(raw.trim()) ? `'${raw}` : raw
}

/** 转义单个 CSV 单元格并防御电子表格公式注入（Formula Injection） */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }
  const neutralized = neutralizeFormulaCell(String(value))

  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`
  }
  return neutralized
}

/** 触发浏览器下载 UTF-8 BOM CSV 文件 */
export function downloadCsvText(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  triggerBlobDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`)
}
