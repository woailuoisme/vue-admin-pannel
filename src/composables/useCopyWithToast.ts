import { useClipboard } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'

/**
 * 带双通道通知反馈的剪贴板复制组合式函数。
 * 统一 Form / Infolist / Map 等模块中的复制交互，避免重复的 try/catch 与 toast 模板。
 */
export function useCopyWithToast(copiedDuring = 1500) {
  const { t } = useI18n()
  const { copy, copied } = useClipboard({ copiedDuring, legacy: true })

  async function copyText(
    value: string | null | undefined,
    customSuccess?: string,
  ): Promise<boolean> {
    if (!value) return false
    try {
      await copy(value)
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
