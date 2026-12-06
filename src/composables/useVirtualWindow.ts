import {
  measureElement as defaultMeasureElement,
  observeElementRect,
  useVirtualizer,
  type Rect,
  type VirtualItem,
  type Virtualizer,
} from '@tanstack/vue-virtual'
import { computed, type ComponentPublicInstance, type MaybeRefOrGetter, toValue } from 'vue'

export interface UseVirtualWindowOptions {
  /** 总条目数 */
  count: MaybeRefOrGetter<number>
  /** 获取实际纵向滚动容器 DOM 元素 */
  getScrollElement: () => HTMLElement | null
  /** 是否启用虚拟滚动 */
  enabled?: MaybeRefOrGetter<boolean>
  /** 每项预估高度 (px) */
  estimateSize?: MaybeRefOrGetter<number>
  /** 可视区外上下额外保留条目数 */
  overscan?: MaybeRefOrGetter<number>
  /** 首帧 / jsdom 无布局尺寸时的默认视口高度 (px) */
  initialHeight?: number
  /** 列表容器默认预估宽度 (px) */
  initialWidth?: number
}

/**
 * 从普通 DOM 元素或 Vue 组件实例中解包底层 `HTMLElement`，供 `measureElement` 使用。
 */
export function unwrapVirtualElement(target: Element | ComponentPublicInstance | null): HTMLElement | null {
  if (!target) return null
  const node = target instanceof Element ? target : target.$el
  return node instanceof HTMLElement ? node : null
}

/**
 * 基于 `@tanstack/vue-virtual` 封装的可复用纵向虚拟窗口状态：
 * 提供激活门控、可见切片条目、上下撑开高度 (`paddingTop` / `paddingBottom`) 与动态行高测量函数。
 */
export function useVirtualWindow(options: UseVirtualWindowOptions) {
  const isEnabled = computed(() => (options.enabled !== undefined ? toValue(options.enabled) : true))
  const totalCount = computed(() => (isEnabled.value ? Math.max(0, toValue(options.count)) : 0))
  const estimatedSize = computed(() => (options.estimateSize !== undefined ? toValue(options.estimateSize) : 44))
  const overscanCount = computed(() => (options.overscan !== undefined ? toValue(options.overscan) : 8))

  const fallbackWidth = options.initialWidth ?? 800
  const fallbackHeight = options.initialHeight ?? 560
  const isTestEnv = import.meta.env.MODE === 'test'

  const virtualizer = useVirtualizer(
    computed(() => ({
      enabled: isEnabled.value,
      count: totalCount.value,
      getScrollElement: options.getScrollElement,
      estimateSize: () => estimatedSize.value,
      overscan: overscanCount.value,
      initialRect: {
        width: fallbackWidth,
        height: fallbackHeight,
      },
      observeElementRect: (instance: Virtualizer<HTMLElement, Element>, cb: (rect: Rect) => void) =>
        observeElementRect(instance, (rect) => {
          if (rect.height > 0 || !isTestEnv) {
            cb(rect)
            return
          }
          cb({
            width: rect.width > 0 ? rect.width : fallbackWidth,
            height: fallbackHeight,
          })
        }),
      measureElement: (
        element: Element,
        entry: ResizeObserverEntry | undefined,
        instance: Virtualizer<HTMLElement, Element>,
      ) => {
        const measured = defaultMeasureElement(element, entry, instance)
        if (measured > 0 || !isTestEnv) return measured
        return estimatedSize.value
      },
    })),
  )

  const virtualItems = computed<VirtualItem[]>(() =>
    isEnabled.value && totalCount.value > 0 ? virtualizer.value.getVirtualItems() : [],
  )

  const totalSize = computed(() => (isEnabled.value && totalCount.value > 0 ? virtualizer.value.getTotalSize() : 0))

  const paddingTop = computed(() => {
    const first = virtualItems.value[0]
    return first ? first.start : 0
  })

  const paddingBottom = computed(() => {
    const items = virtualItems.value
    if (items.length === 0) return 0
    const last = items[items.length - 1]
    return last ? Math.max(0, totalSize.value - last.end) : 0
  })

  function measureElement(target: Element | ComponentPublicInstance | null) {
    if (!isEnabled.value) return
    virtualizer.value.measureElement(unwrapVirtualElement(target))
  }

  return {
    isEnabled,
    virtualizer,
    virtualItems,
    totalSize,
    paddingTop,
    paddingBottom,
    measureElement,
  }
}
