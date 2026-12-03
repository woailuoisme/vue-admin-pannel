import { buildMultipartFilePayload, triggerBlobDownload } from '@/lib/download'
import { http } from '@/lib/http'
import type {
  TableExportFormat,
  TableImportDryRunResult,
  TableImportInspectResult,
  TableImportJobProgress,
  TableImportMode,
  TableServerExportPayload,
} from './types'

function normalizeResourcePath(resource: string): string {
  return resource.replace(/^\/+/, '').replace(/\/+$/, '')
}

export async function exportServerTable(
  resource: string,
  payload: TableServerExportPayload,
  fallbackFilename: string,
  signal?: AbortSignal,
): Promise<void> {
  const path = `/${normalizeResourcePath(resource)}/export`
  const { blob, filename } = await http.download(path, {
    method: 'POST',
    body: payload,
    signal,
  })
  triggerBlobDownload(blob, filename ?? `${fallbackFilename}.${payload.format}`)
}

export async function downloadServerImportTemplate(
  resource: string,
  format: TableExportFormat,
  fallbackFilename: string,
  signal?: AbortSignal,
): Promise<void> {
  const path = `/${normalizeResourcePath(resource)}/import/template?format=${encodeURIComponent(format)}`
  const { blob, filename } = await http.download(path, {
    method: 'GET',
    signal,
  })
  triggerBlobDownload(blob, filename ?? `${fallbackFilename}-import-template.${format}`)
}

export async function inspectServerImportFile(
  resource: string,
  file: File,
  signal?: AbortSignal,
): Promise<TableImportInspectResult> {
  const { body, contentType } = await buildMultipartFilePayload(file, 'file')
  return http.post<TableImportInspectResult>(`/${normalizeResourcePath(resource)}/import/inspect`, body, {
    headers: { 'Content-Type': contentType },
    signal,
  })
}

export function dryRunServerImport(
  resource: string,
  body: {
    fileToken: string
    mapping: Record<string, string | null>
    mode: TableImportMode
  },
  signal?: AbortSignal,
): Promise<TableImportDryRunResult> {
  return http.post<TableImportDryRunResult>(`/${normalizeResourcePath(resource)}/import/dry-run`, body, { signal })
}

export function startServerImportJob(
  resource: string,
  body: {
    fileToken: string
    mapping: Record<string, string | null>
    mode: TableImportMode
  },
  signal?: AbortSignal,
): Promise<{ jobId: string }> {
  return http.post<{ jobId: string }>(`/${normalizeResourcePath(resource)}/import`, body, { signal })
}

export function fetchServerImportJob(jobId: string, signal?: AbortSignal): Promise<TableImportJobProgress> {
  return http.get<TableImportJobProgress>(`/import-jobs/${encodeURIComponent(jobId)}`, { signal })
}

export async function downloadServerImportFailures(
  jobId: string,
  format: TableExportFormat,
  fallbackFilename: string,
  signal?: AbortSignal,
): Promise<void> {
  const { blob, filename } = await http.download(
    `/import-jobs/${encodeURIComponent(jobId)}/failures?format=${encodeURIComponent(format)}`,
    {
      method: 'GET',
      signal,
    },
  )
  triggerBlobDownload(blob, filename ?? `${fallbackFilename}.${format}`)
}
