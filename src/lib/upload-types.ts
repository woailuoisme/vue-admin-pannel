import type { Meta } from '@uppy/core'

/** 上传成功后回填到表单值的文件描述 */
export type UploadedFileItem = {
  id: string
  name: string
  size: number
  type: string
  url: string
}

/** 表单字段与独立上传工具共享的上传配置（不含任何应用层状态） */
export interface SharedFileUploadOptions {
  endpoint?: string
  fieldName?: string
  headers?: Record<string, string> | ((file: File) => Record<string, string>)
  withCredentials?: boolean
  autoProceed?: boolean
  maxConcurrent?: number
  meta?: Meta
  multiple?: boolean
  accept?: string
  maxSizeKb?: number
  maxFiles?: number
}
