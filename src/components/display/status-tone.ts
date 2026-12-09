import type { EnumStatusTone } from '@/lib/enum-catalog'
import { sanitizeUploadedUrl } from '@/lib/url'

export type StatusDotTone = EnumStatusTone

export type CopyableMode = 'always' | 'hover'
export type ImageDisplayShape = 'rounded' | 'circle' | 'square'
export type ImageDisplayAspect = 'square' | 'landscape' | 'video' | 'portrait'
export type ImageDisplaySize = 'sm' | 'default' | 'lg'
export type ImageDisplayLayout = 'stacked' | 'strip'

export interface DisplayImageItem {
  src: string
  alt?: string
}

export type DisplayImageInput =
  | string
  | {
      src?: string | null
      url?: string | null
      alt?: string | null
    }

export const STATUS_DOT_CLASSES: Record<StatusDotTone, string> = {
  success: 'bg-chart-2',
  warning: 'bg-chart-1',
  danger: 'bg-destructive',
  info: 'bg-primary',
  neutral: 'bg-muted-foreground/50',
}

export const IMAGE_SHAPE_CLASSES: Record<ImageDisplayShape, string> = {
  rounded: 'rounded-md',
  circle: 'rounded-full',
  square: 'rounded-none',
}

function toDisplayImageItem(entry: DisplayImageInput | null | undefined, fallbackAlt: string): DisplayImageItem | null {
  if (!entry) return null
  if (typeof entry === 'string') {
    const src = sanitizeUploadedUrl(entry.trim())
    return src ? { src, alt: fallbackAlt } : null
  }
  const src = sanitizeUploadedUrl((entry.src ?? entry.url ?? '').trim())
  if (!src) return null
  return { src, alt: entry.alt?.trim() || fallbackAlt }
}

/**
 * 将字符串或对象（单个/数组）标准化为共享图片画廊项数组。
 */
export function normalizeDisplayImages(raw: unknown, fallbackAlt = ''): DisplayImageItem[] {
  const entries: (DisplayImageInput | null | undefined)[] = Array.isArray(raw)
    ? raw
    : raw != null
      ? [raw as DisplayImageInput]
      : []

  const items: DisplayImageItem[] = []
  for (const entry of entries) {
    const item = toDisplayImageItem(entry, fallbackAlt)
    if (item) items.push(item)
  }
  return items
}
