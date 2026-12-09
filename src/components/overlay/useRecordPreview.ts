import {
  computed,
  shallowReadonly,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef,
} from 'vue'
import { useEventListener } from '@vueuse/core'
import { hasOpenFloatingOverlay, isEditableElement } from '@/lib/dom'

export interface UseRecordPreviewOptions {
  recordIds?: MaybeRefOrGetter<readonly string[]>
}

export interface RecordPreviewHandle {
  open: ShallowRef<boolean>
  recordId: Readonly<Ref<string | null>>
  totalCount: ComputedRef<number>
  currentIndex: ComputedRef<number>
  canNavigate: ComputedRef<boolean>
  hasPrev: ComputedRef<boolean>
  hasNext: ComputedRef<boolean>
  openPreview: (id: string) => void
  closePreview: () => void
  goPrev: () => void
  goNext: () => void
}

/**
 * 通用详情快速预览抽屉状态与 J/K 键盘上下条切换控制器
 */
export function useRecordPreview(options: UseRecordPreviewOptions = {}): RecordPreviewHandle {
  const open = shallowRef(false)
  const recordId = shallowRef<string | null>(null)

  const resolvedIds = computed(() => (options.recordIds ? toValue(options.recordIds) : []))

  const currentIndex = computed(() => {
    if (!recordId.value || resolvedIds.value.length === 0) return -1
    return resolvedIds.value.indexOf(recordId.value)
  })

  const canNavigate = computed(() => resolvedIds.value.length > 1 && currentIndex.value >= 0)
  const hasPrev = computed(() => currentIndex.value > 0)
  const hasNext = computed(() => currentIndex.value >= 0 && currentIndex.value < resolvedIds.value.length - 1)

  function openPreview(id: string) {
    recordId.value = id
    open.value = true
  }

  function closePreview() {
    open.value = false
  }

  function goPrev() {
    if (!hasPrev.value) return
    recordId.value = resolvedIds.value[currentIndex.value - 1] ?? null
  }

  function goNext() {
    if (!hasNext.value) return
    recordId.value = resolvedIds.value[currentIndex.value + 1] ?? null
  }

  watch(open, (isOpen) => {
    if (!isOpen) {
      recordId.value = null
    }
  })

  useEventListener(document, 'keydown', (event: KeyboardEvent) => {
    if (!open.value || !canNavigate.value) return
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (hasOpenFloatingOverlay({ allowSingleDialog: true }) || isEditableElement(document.activeElement)) {
      return
    }

    const key = event.key.toLowerCase()
    if (key === 'j') {
      if (!hasNext.value) return
      event.preventDefault()
      goNext()
    } else if (key === 'k') {
      if (!hasPrev.value) return
      event.preventDefault()
      goPrev()
    }
  })

  return {
    open,
    recordId: shallowReadonly(recordId),
    totalCount: computed(() => resolvedIds.value.length),
    currentIndex,
    canNavigate,
    hasPrev,
    hasNext,
    openPreview,
    closePreview,
    goPrev,
    goNext,
  }
}
