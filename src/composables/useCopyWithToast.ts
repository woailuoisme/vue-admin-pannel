import { shallowReadonly, shallowRef } from 'vue'
import { useClipboard, useTimeoutFn } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'

/**
 * 带双通道通知反馈的剪贴板复制组合式函数。
 * 统一 Display / Form / Infolist / Map 等模块中的复制交互：优先使用标准 `navigator.clipboard.writeText`，
 * 不可用或受限时回退至 VueUse `useClipboard({ legacy: true })`。
 */
export function useCopyWithToast(copiedDuring = 1500) {
  const { t } = useI18n()
  const { copy: legacyCopy, copied: legacyCopied } = useClipboard({ copiedDuring, legacy: true })
  const copied = shallowRef(false)
  const { start: scheduleReset } = useTimeoutFn(
    () => {
      copied.value = false
    },
    copiedDuring,
    { immediate: false },
  )

  async function writeClipboard(value: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value)
        return true
      } catch {
        // Fallback to legacy clipboard path when Clipboard API writeText fails or rejects
      }
    }
    await legacyCopy(value)
    return legacyCopied.value
  }

  async function copyText(value: string | null | undefined, customSuccess?: string): Promise<boolean> {
    if (!value) return false
    try {
      const wrote = await writeClipboard(value)
      if (!wrote) {
        throw new Error('Clipboard copy failed')
      }
      copied.value = true
      scheduleReset()
      notify.success(customSuccess ?? t('table.copyable.copied'))
      return true
    } catch {
      notify.error(t('table.copyable.failed'))
      return false
    }
  }

  return {
    copyText,
    copied: shallowReadonly(copied),
  }
}
