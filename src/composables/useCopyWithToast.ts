import { onScopeDispose, shallowRef } from 'vue'
import { useClipboard } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'

/**
 * 带双通道通知反馈的剪贴板复制组合式函数。
 * 统一 Display / Form / Infolist / Map 等模块中的复制交互，优先调用 Clipboard API，
 * 不可用时回退 VueUse legacy 复制能力。
 */
export function useCopyWithToast(copiedDuring = 1500) {
  const { t } = useI18n()
  const { copy, copied: legacyCopied } = useClipboard({ copiedDuring, legacy: true })
  const copied = shallowRef(false)
  let timerId: ReturnType<typeof setTimeout> | null = null

  onScopeDispose(() => {
    if (timerId !== null) {
      clearTimeout(timerId)
      timerId = null
    }
  })

  async function copyText(
    value: string | null | undefined,
    customSuccess?: string,
  ): Promise<boolean> {
    if (!value) return false
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        await copy(value)
        if (!legacyCopied.value) {
          throw new Error('Clipboard API unavailable')
        }
      }
      copied.value = true
      if (timerId !== null) {
        clearTimeout(timerId)
      }
      timerId = setTimeout(() => {
        copied.value = false
        timerId = null
      }, copiedDuring)
      notify.success(customSuccess ?? t('table.copyable.copied'))
      return true
    } catch {
      notify.error(t('table.copyable.failed'))
      return false
    }
  }

  return {
    copyText,
    copied,
  }
}
