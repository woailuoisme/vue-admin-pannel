import Uppy, { type Body, type Meta, type UppyFile } from '@uppy/core'
import XHRUpload, { type XhrUploadOpts } from '@uppy/xhr-upload'
import { compact } from 'es-toolkit/array'
import { joinURL, withLeadingSlash } from 'ufo'
import { buildApiRequestHeaders, getApiBaseUrl, notifyHttpAuthFailure, refreshAuthToken } from './http'
import type { SharedFileUploadOptions, UploadedFileItem } from './upload-types'
import { compactUrlString, sanitizeUploadedUrl } from './url'

export type { SharedFileUploadOptions, UploadedFileItem } from './upload-types'

/** 自定义上传实现：返回 URL 字符串或完整文件描述 */
export type UploaderFn = (file: File) => Promise<UploadedFileItem | string>

export interface CreateUppyOptions extends SharedFileUploadOptions {
  id?: string
  /** 自定义上传实现，存在时替代内置 XHRUpload */
  uploader?: UploaderFn
}

export type AppUppyFile<B extends Body = Record<string, never>> = UppyFile<Meta, B>
export type AppUppyInstance<B extends Body = Record<string, never>> = Uppy<Meta, B>

const SAFE_HTTP_URL_RE = /^https?:\/\//i

export function resolveUploadEndpoint(endpoint?: string): string {
  const raw = compactUrlString(endpoint?.trim() || '/uploads') || '/uploads'
  if (SAFE_HTTP_URL_RE.test(raw)) {
    return raw
  }
  const normalized = withLeadingSlash(raw)
  if (normalized.startsWith('//')) {
    return '/uploads'
  }
  const baseUrl = getApiBaseUrl()
  if (!baseUrl) {
    return normalized
  }
  if (normalized === baseUrl || normalized.startsWith(`${baseUrl}/`)) {
    return normalized
  }
  return joinURL(baseUrl, normalized)
}

function parseAllowedFileTypes(accept?: string): string[] | undefined {
  if (!accept) return undefined
  const items = compact(accept.split(',').map((part) => part.trim()))
  return items.length > 0 ? items : undefined
}

/** 按 accept 规则（精确 MIME、`type/*`、`.ext`）校验文件是否被允许 */
export function isAcceptedFile(file: { name?: string | null; type?: string | null }, accept?: string): boolean {
  const patterns = parseAllowedFileTypes(accept)
  if (!patterns) return true
  const fileType = (file.type ?? '').toLowerCase()
  const fileName = (file.name ?? '').toLowerCase()
  return patterns.some((pattern) => {
    const normalized = pattern.toLowerCase()
    if (normalized.startsWith('.')) return fileName.endsWith(normalized)
    if (normalized.endsWith('/*')) return fileType.startsWith(normalized.slice(0, -1))
    return fileType === normalized
  })
}

function mergeRequestHeaders(
  defaults: Record<string, string>,
  overrides: Record<string, string>,
): Record<string, string> {
  const merged = new Map<string, [string, string]>()
  for (const [key, value] of Object.entries(defaults)) {
    merged.set(key.toLowerCase(), [key, value])
  }
  for (const [key, value] of Object.entries(overrides)) {
    merged.set(key.toLowerCase(), [key, value])
  }
  return Object.fromEntries(merged.values())
}

function resolveCallbackFile(
  fileData: unknown,
  fallbackMeta?: { name?: string | null; type?: string | null },
): File | null {
  if (fileData instanceof File) return fileData
  if (fileData instanceof Blob) {
    return new File([fileData], fallbackMeta?.name || 'file', {
      type: fallbackMeta?.type || fileData.type || 'application/octet-stream',
    })
  }
  return null
}

function buildUppyRequestHeaders(
  headersOption: SharedFileUploadOptions['headers'],
  fileData: unknown,
  fallbackMeta?: { name?: string | null; type?: string | null },
): Record<string, string> {
  const defaults = Object.fromEntries(buildApiRequestHeaders().entries())

  let customHeaders: Record<string, string> = {}
  if (typeof headersOption === 'function') {
    const fileArg = resolveCallbackFile(fileData, fallbackMeta)
    if (fileArg) {
      customHeaders = headersOption(fileArg)
    }
  } else if (typeof headersOption === 'object' && headersOption) {
    customHeaders = headersOption
  }

  return mergeRequestHeaders(defaults, customHeaders)
}

function parseServerErrorMessage(xhr: XMLHttpRequest): string {
  try {
    const payload = JSON.parse(xhr.responseText || '{}') as {
      message?: unknown
      errors?: Record<string, unknown>
    }
    if (payload.errors && typeof payload.errors === 'object') {
      const firstFieldError = Object.values(payload.errors)
        .flatMap((entry) => (Array.isArray(entry) ? entry : [entry]))
        .find((entry) => typeof entry === 'string' && entry.length > 0)
      if (typeof firstFieldError === 'string') return firstFieldError
    }
    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message.trim()
    }
  } catch {
    // Non-JSON response falls through to status text
  }
  return xhr.statusText || `HTTP ${xhr.status}`
}

export function toUploadedFileItem(
  file: { id: string; name?: string | null; size?: number | null; type?: string | null },
  rawBody: unknown,
): UploadedFileItem {
  const parsed = rawBody && typeof rawBody === 'object' ? (rawBody as Partial<UploadedFileItem>) : {}
  const parsedSize = Number(parsed.size)
  const fallbackSize = Number(file.size ?? 0)
  return {
    id: String(parsed.id || file.id || crypto.randomUUID()),
    name: String(parsed.name || file.name || 'file'),
    size: Number.isFinite(parsedSize) ? parsedSize : Number.isFinite(fallbackSize) ? fallbackSize : 0,
    type: String(parsed.type || file.type || 'application/octet-stream'),
    url: sanitizeUploadedUrl(String(parsed.url ?? '')),
  }
}

/** 归一化自定义上传结果（URL 字符串或完整文件描述） */
function normalizeUploadResult(file: File, result: UploadedFileItem | string): UploadedFileItem {
  const body = typeof result === 'string' ? { url: result } : result
  return toUploadedFileItem(
    {
      id: `upl_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      name: file.name,
      size: file.size,
      type: file.type,
    },
    body,
  )
}

function resolveUppyCoreConfig(options: SharedFileUploadOptions) {
  const isMultiple = Boolean(options.multiple)
  return {
    autoProceed: options.autoProceed ?? true,
    meta: options.meta ?? {},
    restrictions: {
      maxFileSize: options.maxSizeKb ? options.maxSizeKb * 1024 : null,
      maxNumberOfFiles: isMultiple ? (options.maxFiles ?? null) : 1,
      allowedFileTypes: parseAllowedFileTypes(options.accept) ?? null,
    },
  }
}

function resolveXhrPluginConfig<B extends Body>(options: SharedFileUploadOptions): XhrUploadOpts<Meta, B> {
  return {
    endpoint: resolveUploadEndpoint(options.endpoint),
    fieldName: options.fieldName ?? 'file',
    limit: options.maxConcurrent ?? 4,
    withCredentials: options.withCredentials ?? false,
    headers: (file: AppUppyFile<B>) =>
      buildUppyRequestHeaders(options.headers, file.data, {
        name: file.name,
        type: file.type,
      }),
  }
}

/** 运行时同步 Uppy 实例配置（XHRUpload 与 custom uploader 模式以创建时为准） */
export function syncUppyInstanceOptions<B extends Body = Record<string, never>>(
  uppy: AppUppyInstance<B>,
  options: SyncUppyOptions = {},
): void {
  uppy.setOptions(resolveUppyCoreConfig(options))
  uppy.getPlugin('XHRUpload')?.setOptions(resolveXhrPluginConfig<B>(options))
  const holder = customUploaders.get(uppy)
  if (holder && options.uploader) {
    holder.uploader = options.uploader
  }
}

/** 支持运行时替换自定义上传实现，供 syncUppyInstanceOptions 更新 */
interface SyncUppyOptions extends SharedFileUploadOptions {
  uploader?: UploaderFn
}

const customUploaders = new WeakMap<object, { uploader: UploaderFn }>()

/** 以 Uppy uploader 处理器实现自定义上传，成功/失败都走标准 Uppy 事件 */
function attachCustomUploader<B extends Body>(uppy: AppUppyInstance<B>, holder: { uploader: UploaderFn }): void {
  customUploaders.set(uppy, holder)

  uppy.addUploader(async (fileIDs: string[]) => {
    await Promise.all(
      fileIDs.map(async (fileId) => {
        const file = uppy.getFile(fileId)
        if (!file) return

        const data = file.data
        if (!(data instanceof Blob)) {
          uppy.emit('upload-error', file, {
            name: 'UploadError',
            message: `Unsupported upload payload: ${file.name ?? 'file'}`,
          })
          return
        }

        const payload = data instanceof File ? data : new File([data], file.name ?? 'file', { type: file.type ?? '' })

        uppy.setFileState(file.id, {
          progress: {
            ...file.progress,
            uploadStarted: Date.now(),
            bytesUploaded: 0,
            bytesTotal: file.size || 1,
            percentage: 0,
          },
        })

        try {
          const item = normalizeUploadResult(payload, await holder.uploader(payload))
          uppy.emit('upload-success', file, {
            status: 201,
            body: item as unknown as B,
            uploadURL: item.url,
          })
        } catch (error) {
          uppy.emit('upload-error', file, {
            name: 'UploadError',
            message: error instanceof Error ? error.message : String(error),
          })
        }
      }),
    )
  })
}

export function createUppyInstance<B extends Body = Record<string, never>>(
  options: CreateUppyOptions = {},
): AppUppyInstance<B> {
  const uppy = new Uppy<Meta, B>({
    id: options.id ?? `uppy-${crypto.randomUUID().slice(0, 8)}`,
    allowMultipleUploadBatches: true,
    ...resolveUppyCoreConfig(options),
  })

  if (options.uploader) {
    attachCustomUploader(uppy, { uploader: options.uploader })
    return uppy
  }

  uppy.use(XHRUpload<Meta, B>, {
    ...resolveXhrPluginConfig<B>(options),
    method: 'POST',
    formData: true,
    shouldRetry: (xhr: XMLHttpRequest) => xhr.status === 0 || xhr.status === 429 || xhr.status >= 500,
    onAfterResponse: (xhr: XMLHttpRequest) => {
      if (xhr.status >= 400) {
        throw new Error(parseServerErrorMessage(xhr))
      }
    },
  })

  return uppy
}

async function runSingleUppyAttempt(
  file: File,
  options: Pick<CreateUppyOptions, 'endpoint' | 'fieldName' | 'headers' | 'withCredentials' | 'maxSizeKb' | 'accept'>,
): Promise<{ item?: UploadedFileItem; unauthorized?: boolean }> {
  let unauthorized = false
  const uppy = createUppyInstance<UploadedFileItem>({
    ...options,
    multiple: false,
    autoProceed: false,
  })
  uppy.on('upload-error', (_file, _err, response) => {
    if (response && typeof response === 'object' && 'status' in response && response.status === 401) {
      unauthorized = true
    }
  })

  try {
    const fileId = uppy.addFile({
      name: file.name,
      type: file.type,
      data: file,
    })

    const result = await uppy.upload()
    const failed = result?.failed?.[0]
    if (failed) {
      if (unauthorized) {
        return { unauthorized: true }
      }
      throw new Error(failed.error || `Failed to upload ${file.name}`)
    }

    const uploaded = result?.successful?.[0] ?? uppy.getFile(fileId)
    const item = toUploadedFileItem(
      { id: fileId, name: file.name, size: file.size, type: file.type },
      uploaded?.response?.body,
    )
    if (!item.url) {
      throw new Error(`Upload succeeded without file URL for ${file.name}`)
    }
    return { item }
  } finally {
    uppy.destroy()
  }
}

/**
 * 使用一次性 Uppy + XHRUpload 实例上传单个文件（支持 401 单飞刷新后自动重试一次）
 */
export async function uploadFileWithUppy(
  file: File,
  options: Pick<
    CreateUppyOptions,
    'endpoint' | 'fieldName' | 'headers' | 'withCredentials' | 'maxSizeKb' | 'accept'
  > = {},
): Promise<UploadedFileItem> {
  const first = await runSingleUppyAttempt(file, options)
  if (first.item) return first.item
  if (first.unauthorized) {
    if (await refreshAuthToken()) {
      const retried = await runSingleUppyAttempt(file, options)
      if (retried.item) return retried.item
      if (retried.unauthorized) {
        notifyHttpAuthFailure()
      }
    } else {
      notifyHttpAuthFailure()
    }
  }
  throw new Error(`Failed to upload ${file.name}`)
}
