export { default as AdaptiveOverlay } from './AdaptiveOverlay.vue'
export { default as RecordPreviewSheet } from './RecordPreviewSheet.vue'
export { useRecordPreview, type RecordPreviewHandle, type UseRecordPreviewOptions } from './useRecordPreview'
export type {
  OverlayFullscreenMode,
  OverlayOptions,
  OverlayPresentation,
  OverlayResponsiveMode,
  OverlayScrollMode,
  OverlaySide,
  OverlaySize,
  ResolvedOverlayOptions,
} from './types'
export { buildDialogContentClass, buildSheetContentClass, resolveOverlayOptions } from './variants'
