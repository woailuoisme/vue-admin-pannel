import { cn } from 'cn'
import type {
  OverlayOptions,
  OverlayPresentation,
  OverlayScrollMode,
  OverlaySide,
  OverlaySize,
  ResolvedOverlayOptions,
} from './types'

export const DIALOG_SIZE_CLASSES: Record<OverlaySize, string> = {
  xs: 'sm:max-w-xs',
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  '2xl': 'sm:max-w-2xl',
  '3xl': 'sm:max-w-3xl',
  '4xl': 'sm:max-w-4xl',
  '5xl': 'sm:max-w-5xl',
  '6xl': 'sm:max-w-6xl',
  '7xl': 'sm:max-w-7xl',
  full: 'max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-2rem)] h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)]',
}

export const SHEET_HORIZONTAL_SIZE_CLASSES: Record<OverlaySize, string> = {
  xs: 'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-xs data-[side=right]:sm:max-w-xs',
  sm: 'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm',
  md: 'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-md data-[side=right]:sm:max-w-md',
  lg: 'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-lg data-[side=right]:sm:max-w-lg',
  xl: 'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-xl data-[side=right]:sm:max-w-xl',
  '2xl':
    'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-2xl data-[side=right]:sm:max-w-2xl',
  '3xl':
    'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-3xl data-[side=right]:sm:max-w-3xl',
  '4xl':
    'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-4xl data-[side=right]:sm:max-w-4xl',
  '5xl':
    'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-5xl data-[side=right]:sm:max-w-5xl',
  '6xl':
    'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-6xl data-[side=right]:sm:max-w-6xl',
  '7xl':
    'data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-7xl data-[side=right]:sm:max-w-7xl',
  full: 'data-[side=left]:w-screen data-[side=right]:w-screen data-[side=left]:max-w-none data-[side=right]:max-w-none data-[side=left]:sm:max-w-none data-[side=right]:sm:max-w-none',
}

export const SHEET_VERTICAL_HEIGHT_CLASSES: Record<OverlaySize, string> = {
  xs: 'max-h-[40dvh]',
  sm: 'max-h-[50dvh]',
  md: 'max-h-[60dvh]',
  lg: 'max-h-[70dvh]',
  xl: 'max-h-[75dvh]',
  '2xl': 'max-h-[80dvh]',
  '3xl': 'max-h-[85dvh]',
  '4xl': 'max-h-[88dvh]',
  '5xl': 'max-h-[90dvh]',
  '6xl': 'max-h-[92dvh]',
  '7xl': 'max-h-[94dvh]',
  full: 'h-dvh max-h-dvh',
}

export interface LegacyOverlayFields extends OverlayOptions {
  /** 兼容旧 ActionModalConfig 的 slideOver 布尔开关 */
  slideOver?: boolean
}

function normalizeScrollMode(
  scrollable: OverlayOptions['scrollable'],
  fallback: OverlayScrollMode | 'none',
): OverlayScrollMode | 'none' {
  if (scrollable === undefined) return fallback
  if (scrollable === false) return 'none'
  if (scrollable === true) return 'body'
  return scrollable
}

/**
 * 合并基础配置、兼容字段（如 slideOver）与动作级局部覆写，返回标准化后的覆盖层选项。
 */
export function resolveOverlayOptions(
  base?: LegacyOverlayFields | null,
  override?: OverlayOptions | null,
  defaults?: Partial<OverlayOptions>,
): ResolvedOverlayOptions {
  const presentation: OverlayPresentation =
    override?.presentation ??
    base?.presentation ??
    (base?.slideOver ? 'sheet' : undefined) ??
    defaults?.presentation ??
    'dialog'

  const size: OverlaySize =
    override?.size ?? base?.size ?? defaults?.size ?? (presentation === 'sheet' ? 'lg' : 'md')

  const side: OverlaySide = override?.side ?? base?.side ?? defaults?.side ?? 'right'

  const fullscreen = override?.fullscreen ?? base?.fullscreen ?? defaults?.fullscreen ?? false

  const defaultScroll = normalizeScrollMode(defaults?.scrollable, 'body')
  const baseScroll = normalizeScrollMode(base?.scrollable, defaultScroll)
  const scrollMode = normalizeScrollMode(override?.scrollable, baseScroll)

  const responsive = override?.responsive ?? base?.responsive ?? defaults?.responsive ?? 'drawer'

  const stickyHeader =
    override?.stickyHeader ?? base?.stickyHeader ?? defaults?.stickyHeader ?? true
  const stickyFooter =
    override?.stickyFooter ?? base?.stickyFooter ?? defaults?.stickyFooter ?? true
  const closeOnClickOutside =
    override?.closeOnClickOutside ??
    base?.closeOnClickOutside ??
    defaults?.closeOnClickOutside ??
    true

  const contentClass = cn(defaults?.contentClass, base?.contentClass, override?.contentClass)

  return {
    presentation,
    size,
    side,
    fullscreen,
    scrollMode,
    responsive,
    stickyHeader,
    stickyFooter,
    closeOnClickOutside,
    contentClass: contentClass || undefined,
  }
}

export function buildDialogContentClass(
  options: ResolvedOverlayOptions,
  isFullscreen: boolean,
): string {
  const isPageScroll = options.scrollMode === 'page' && !isFullscreen

  return cn(
    'flex flex-col gap-0 p-0',
    isPageScroll ? 'my-6' : 'overflow-hidden',
    !isFullscreen && options.scrollMode === 'body' && 'max-h-[90dvh]',
    isFullscreen
      ? 'fixed inset-0 top-0 left-0 h-dvh max-h-dvh w-screen max-w-none sm:max-w-none translate-x-0 translate-y-0 rounded-none border-0 my-0'
      : DIALOG_SIZE_CLASSES[options.size],
    options.contentClass,
  )
}

export function buildSheetContentClass(
  options: ResolvedOverlayOptions,
  isFullscreen: boolean,
): string {
  const isHorizontal = options.side === 'left' || options.side === 'right'

  return cn(
    'flex flex-col gap-0 p-0 overflow-hidden',
    isFullscreen
      ? 'inset-0 h-dvh max-h-dvh w-screen max-w-none border-0 data-[side=left]:w-screen data-[side=right]:w-screen data-[side=left]:max-w-none data-[side=right]:max-w-none data-[side=left]:sm:max-w-none data-[side=right]:sm:max-w-none'
      : isHorizontal
        ? SHEET_HORIZONTAL_SIZE_CLASSES[options.size]
        : SHEET_VERTICAL_HEIGHT_CLASSES[options.size],
    options.contentClass,
  )
}
