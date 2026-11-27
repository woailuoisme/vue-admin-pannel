export type OverlayPresentation = 'dialog' | 'sheet'

export type OverlaySize =
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'
  | '2xl'
  | '3xl'
  | '4xl'
  | '5xl'
  | '6xl'
  | '7xl'
  | 'full'

export type OverlaySide = 'right' | 'left' | 'top' | 'bottom'

export type OverlayScrollMode = 'body' | 'page'

export type OverlayResponsiveMode = 'drawer' | 'fullscreen' | 'none'

export type OverlayFullscreenMode = boolean | 'toggle'

/**
 * 覆盖层（Dialog / Sheet / 移动端 Drawer）统一声明式配置契约。
 * 供 ResourceFormConfig、ResourceShowConfig 与 ActionModalConfig 共同复用。
 */
export interface OverlayOptions {
  /** 容器形态：居中弹窗或侧滑抽屉，默认 'dialog' */
  presentation?: OverlayPresentation
  /** 响应式宽度预设，覆盖 xs ~ 7xl 与 full */
  size?: OverlaySize
  /** Sheet 滑出方向，默认 'right' */
  side?: OverlaySide
  /** 全屏模式：false 禁用（默认），'toggle' 显示右上角切换按钮，true 初始全屏且可还原 */
  fullscreen?: OverlayFullscreenMode
  /** 滚动模式：'body'（默认，固定页眉页脚 + 主体滚动）、'page'（整页居中滚动）、false（不限制内部滚动） */
  scrollable?: boolean | OverlayScrollMode
  /** 移动端（<640px）降级策略：'drawer'（默认底部手势抽屉）、'fullscreen'（全屏铺满）、'none' */
  responsive?: OverlayResponsiveMode
  /** page 滚动模式下是否保持 Header / Footer 粘性吸顶吸底，默认 true */
  stickyHeader?: boolean
  stickyFooter?: boolean
  /** 点击遮罩是否允许关闭（默认 true；表单有未保存更改时会自动拦截确认） */
  closeOnClickOutside?: boolean
  /** 透传额外容器类名 */
  contentClass?: string
}

export interface ResolvedOverlayOptions {
  presentation: OverlayPresentation
  size: OverlaySize
  side: OverlaySide
  fullscreen: OverlayFullscreenMode
  scrollMode: OverlayScrollMode | 'none'
  responsive: OverlayResponsiveMode
  stickyHeader: boolean
  stickyFooter: boolean
  closeOnClickOutside: boolean
  contentClass?: string
}
