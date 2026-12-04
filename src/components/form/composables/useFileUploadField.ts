import { computed, onScopeDispose, readonly, shallowRef, watch, type MaybeRefOrGetter, toValue } from 'vue'
import { i18n } from '@/locales'
import {
  createUppyInstance,
  isAcceptedFile,
  syncUppyInstanceOptions,
  toUploadedFileItem,
  type AppUppyFile,
  type AppUppyInstance,
  type CreateUppyOptions,
  type UploadedFileItem,
} from '@/lib/upload'
import { sanitizeUploadedUrl } from '@/lib/url'
import type { FileUploadFieldConfig } from '../types'
import { moveArrayItem, reorderArrayItem } from '../sortable/sortable-utils'

export interface QueueFileItem {
  id: string
  name: string
  size: number
  type: string
  previewUrl: string
  showPreview: boolean
  percentage: number
  status: 'idle' | 'uploading' | 'error'
  errorMessage?: string
}

export interface PersistedFileView extends UploadedFileItem {
  showPreview: boolean
}

export interface UseFileUploadFieldOptions {
  id: MaybeRefOrGetter<string>
  modelValue: MaybeRefOrGetter<unknown>
  config: MaybeRefOrGetter<FileUploadFieldConfig>
  disabled: MaybeRefOrGetter<boolean>
  onCommit: (nextValue: UploadedFileItem | UploadedFileItem[] | string | string[] | null) => void
}

function isImage(type: string, url: string): boolean {
  if (type) return type.startsWith('image/')
  return /^data:image\//i.test(url)
}

function extractUrlFileName(safeUrl: string): string {
  const pathPart = safeUrl.split('?')[0] ?? safeUrl
  const segment = pathPart.split('/').pop() || safeUrl
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

function normalizePersistedItem(raw: unknown, idx: number): UploadedFileItem | null {
  if (!raw) return null
  if (typeof raw === 'string') {
    const safeUrl = sanitizeUploadedUrl(raw)
    if (!safeUrl) return null
    const cleanPath = safeUrl.split('?')[0] ?? safeUrl
    return {
      id: `url-${idx}-${safeUrl}`,
      name: extractUrlFileName(safeUrl),
      size: 0,
      type: /\.(png|jpe?g|gif|webp)$/i.test(cleanPath) ? 'image/unknown' : 'application/octet-stream',
      url: safeUrl,
    }
  }
  if (typeof raw === 'object') {
    const obj = raw as Partial<UploadedFileItem>
    const url = sanitizeUploadedUrl(String(obj.url ?? ''))
    const size = Number(obj.size ?? 0)
    return {
      id: String(obj.id || `file-${idx}-${url || obj.name || 'item'}`),
      name: String(obj.name || 'file'),
      size: Number.isFinite(size) ? size : 0,
      type: String(obj.type ?? ''),
      url,
    }
  }
  return null
}

function resolveQueueFileStatus(file: AppUppyFile): QueueFileItem['status'] {
  if (file.error) return 'error'
  if (file.progress?.uploadStarted != null) return 'uploading'
  return 'idle'
}

/**
 * 封装 Uppy v6 上传队列管理、限制提示、预览缓存、并发批次合并与持久化排序操作。
 */
export function useFileUploadField(options: UseFileUploadFieldOptions) {
  const t = i18n.global.t
  const localError = shallowRef<string | null>(null)
  const queueFiles = shallowRef<readonly QueueFileItem[]>([])
  const persistedList = shallowRef<readonly UploadedFileItem[]>([])
  const previewUrls = new Map<string, string>()

  const isMultiple = computed(() => Boolean(toValue(options.config).multiple))
  const canDragSort = computed(() => Boolean(toValue(options.config).reorderable && isMultiple.value))
  const effectiveMaxFiles = computed(() => (isMultiple.value ? toValue(options.config).maxFiles : 1))
  const hasIdleFiles = computed(() => queueFiles.value.some((item) => item.status === 'idle'))
  const isUploading = computed(() => queueFiles.value.some((item) => item.status === 'uploading'))

  function revokePreviewUrl(fileId: string) {
    const existing = previewUrls.get(fileId)
    if (existing?.startsWith('blob:')) {
      URL.revokeObjectURL(existing)
    }
    previewUrls.delete(fileId)
  }

  function getOrCreatePreviewUrl(file: AppUppyFile): string {
    const cached = previewUrls.get(file.id)
    if (cached) return cached
    if (file.data instanceof Blob && file.type?.startsWith('image/') && typeof URL.createObjectURL === 'function') {
      const objectUrl = URL.createObjectURL(file.data)
      previewUrls.set(file.id, objectUrl)
      return objectUrl
    }
    return ''
  }

  watch(
    () => toValue(options.modelValue),
    (next) => {
      if (Array.isArray(next)) {
        persistedList.value = next.map(normalizePersistedItem).filter((item): item is UploadedFileItem => item !== null)
        return
      }
      const single = normalizePersistedItem(next, 0)
      persistedList.value = single ? [single] : []
    },
    { immediate: true },
  )

  const persistedFileViews = computed<readonly PersistedFileView[]>(() => {
    const showPreviewEnabled = toValue(options.config).imagePreview !== false
    return persistedList.value.map((item) => ({
      ...item,
      showPreview: showPreviewEnabled && Boolean(item.url) && isImage(item.type, item.url),
    }))
  })

  function emitValue(nextItems: UploadedFileItem[]) {
    const normalized = isMultiple.value ? nextItems : nextItems.slice(-1)
    persistedList.value = normalized

    const useUrlMode = toValue(options.config).valueMode === 'url'
    if (!isMultiple.value) {
      const first = normalized[0] ?? null
      if (!first) {
        options.onCommit(null)
        return
      }
      options.onCommit(useUrlMode ? first.url : first)
    } else {
      options.onCommit(useUrlMode ? normalized.map((item) => item.url) : normalized)
    }
  }

  function syncQueueSnapshot(uppyInstance: AppUppyInstance) {
    const showPreviewEnabled = toValue(options.config).imagePreview !== false
    const next: QueueFileItem[] = []
    for (const file of uppyInstance.getFiles()) {
      if (file.progress?.uploadComplete && !file.error) {
        continue
      }
      const status = resolveQueueFileStatus(file)
      const previewUrl = getOrCreatePreviewUrl(file)
      next.push({
        id: file.id,
        name: file.name ?? 'file',
        size: file.size ?? 0,
        type: file.type ?? 'application/octet-stream',
        previewUrl,
        showPreview: showPreviewEnabled && Boolean(previewUrl),
        percentage: Math.round(file.progress?.percentage ?? 0),
        status,
        errorMessage: file.error || undefined,
      })
    }
    queueFiles.value = next
  }

  /**
   * 按配置结构化推断限制原因，避免依赖 Uppy 的英文错误文案
   */
  function describeRestriction(file: AppUppyFile | undefined): string {
    const cfg = toValue(options.config)
    if (file && !isAcceptedFile({ name: file.name, type: file.type }, cfg.accept)) {
      return t('form.fileTypeNotAllowed', { accept: cfg.accept ?? '' })
    }
    if (cfg.maxSizeKb && (file?.size ?? 0) > cfg.maxSizeKb * 1024) {
      return t('form.fileTooLarge', { size: cfg.maxSizeKb })
    }
    const total = persistedList.value.length + queueFiles.value.length
    if (isMultiple.value && cfg.maxFiles && total >= cfg.maxFiles) {
      return t('form.maxFilesExceeded', { count: cfg.maxFiles })
    }
    return t('form.uploadFailed')
  }

  function resolveUppyOptions(): CreateUppyOptions {
    const cfg = toValue(options.config)
    return {
      endpoint: cfg.endpoint,
      fieldName: cfg.fieldName,
      headers: cfg.headers,
      withCredentials: cfg.withCredentials,
      autoProceed: cfg.autoProceed ?? true,
      maxConcurrent: cfg.maxConcurrent,
      meta: cfg.meta,
      multiple: isMultiple.value,
      accept: cfg.accept,
      maxSizeKb: cfg.maxSizeKb,
      maxFiles: effectiveMaxFiles.value,
      uploader: cfg.onUpload,
    }
  }

  function buildUppy(): AppUppyInstance {
    const instance = createUppyInstance({
      id: `form-upload-${toValue(options.id)}`,
      ...resolveUppyOptions(),
    })

    instance.setOptions({
      onBeforeFileAdded: (currentFile, files) => {
        if (toValue(options.disabled)) return false
        const cfg = toValue(options.config)
        if (!isAcceptedFile(currentFile, cfg.accept)) {
          localError.value = t('form.fileTypeNotAllowed', { accept: cfg.accept ?? '' })
          return false
        }
        if (cfg.maxSizeKb && (currentFile.size ?? 0) > cfg.maxSizeKb * 1024) {
          localError.value = t('form.fileTooLarge', { size: cfg.maxSizeKb })
          return false
        }
        if (isMultiple.value && cfg.maxFiles) {
          const queuedCount = Object.values(files).filter((f) => !f.progress?.uploadComplete).length
          if (persistedList.value.length + queuedCount >= cfg.maxFiles) {
            localError.value = t('form.maxFilesExceeded', { count: cfg.maxFiles })
            return false
          }
        }
        localError.value = null
        return true
      },
    })

    instance.on('file-added', () => {
      localError.value = null
      syncQueueSnapshot(instance)
    })

    instance.on('upload-progress', () => {
      syncQueueSnapshot(instance)
    })

    instance.on('upload-error', (_file, error) => {
      localError.value = error?.message || t('form.uploadFailed')
      syncQueueSnapshot(instance)
    })

    instance.on('restriction-failed', (file) => {
      if (toValue(options.disabled) || localError.value) return
      localError.value = describeRestriction(file)
    })

    instance.on('file-removed', (file) => {
      revokePreviewUrl(file.id)
      const remainingError = instance.getFiles().find((f) => f.error)?.error
      localError.value = remainingError ?? null
      syncQueueSnapshot(instance)
    })

    instance.on('upload-success', (file, response) => {
      if (!file) return
      const item = toUploadedFileItem(file, response.body)
      if (!item.url) {
        instance.setFileState(file.id, {
          error: t('form.uploadFailed'),
          progress: { ...file.progress, uploadComplete: false },
        })
        localError.value = t('form.uploadFailed')
        syncQueueSnapshot(instance)
        return
      }

      instance.removeFile(file.id)
      if (isMultiple.value) {
        emitValue([...persistedList.value, item])
      } else {
        emitValue([item])
      }
    })

    instance.on('complete', () => {
      syncQueueSnapshot(instance)
    })

    return instance
  }

  const uppy = shallowRef<AppUppyInstance>(buildUppy())

  watch(
    () => {
      const cfg = toValue(options.config)
      return [
        cfg.accept,
        cfg.maxSizeKb,
        cfg.maxFiles,
        cfg.multiple,
        cfg.autoProceed,
        cfg.meta,
        cfg.endpoint,
        cfg.fieldName,
        cfg.headers,
        cfg.withCredentials,
        cfg.maxConcurrent,
        cfg.onUpload,
      ]
    },
    () => {
      syncUppyInstanceOptions(uppy.value, resolveUppyOptions())
    },
  )

  onScopeDispose(() => {
    for (const url of previewUrls.values()) {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url)
      }
    }
    previewUrls.clear()
    uppy.value.destroy()
  })

  function addIncomingFiles(files: File[]) {
    if (toValue(options.disabled) || files.length === 0) return
    if (!isMultiple.value) {
      const existingIds = uppy.value.getFiles().map((f) => f.id)
      if (existingIds.length > 0) {
        uppy.value.removeFiles(existingIds)
      }
    }
    try {
      uppy.value.addFiles(
        files.map((file) => ({
          source: 'drag-drop',
          name: file.name,
          type: file.type,
          data: file,
        })),
      )
    } catch {
      // onBeforeFileAdded / restriction-failed 已写入结构化 localError
    }
  }

  function startUpload() {
    if (toValue(options.disabled)) return
    localError.value = null
    void uppy.value.upload()
  }

  function retryUpload(fileId: string) {
    if (toValue(options.disabled)) return
    localError.value = null
    void uppy.value.retryUpload(fileId)
  }

  function cancelUpload(fileId: string) {
    if (toValue(options.disabled)) return
    uppy.value.removeFile(fileId)
  }

  function removeFile(idx: number) {
    if (toValue(options.disabled)) return
    emitValue(persistedList.value.filter((_, i) => i !== idx))
  }

  function moveFile(idx: number, delta: -1 | 1) {
    if (toValue(options.disabled) || !isMultiple.value) return
    const next = moveArrayItem(persistedList.value, idx, delta)
    if (next) emitValue(next)
  }

  function reorderFiles(fromIndex: number, toIndex: number) {
    if (toValue(options.disabled) || !canDragSort.value) return
    const next = reorderArrayItem(persistedList.value, fromIndex, toIndex)
    if (next) emitValue(next)
  }

  return {
    uppy,
    localError: readonly(localError),
    queueFiles: readonly(queueFiles),
    persistedFileViews,
    isMultiple,
    canDragSort,
    hasIdleFiles,
    isUploading,
    addIncomingFiles,
    startUpload,
    retryUpload,
    cancelUpload,
    removeFile,
    moveFile,
    reorderFiles,
  }
}
