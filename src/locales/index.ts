import { computed, shallowRef } from 'vue'
import {
  baseLocale,
  isLocale,
  localStorageKey,
  overwriteGetLocale,
  overwriteSetLocale,
  setLocale,
  type locales,
} from '@/paraglide/runtime'

export type AppLocale = (typeof locales)[number]

function getInitialLocale(): AppLocale {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(localStorageKey)
    if (isLocale(saved)) {
      return saved
    }
  }
  return baseLocale
}

const activeLocale = shallowRef<AppLocale>(getInitialLocale())

function syncDocumentLang(lang: AppLocale) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang
  }
}

let initialized = false

/** 注册 Paraglide 响应式语言读写钩子并同步 html lang 属性 */
export function initI18n(): void {
  if (initialized) return
  initialized = true
  syncDocumentLang(activeLocale.value)
  overwriteGetLocale(() => activeLocale.value)
  overwriteSetLocale((next) => {
    if (!isLocale(next)) return
    activeLocale.value = next
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(localStorageKey, next)
      } catch {
        // 忽略受限存储上下文错误
      }
    }
    syncDocumentLang(next)
  })
}

initI18n()

/** 当前激活语言的只读响应式引用（供组件显示或副作用监听） */
export const currentLocale = computed(() => activeLocale.value)

/** 无刷新切换当前界面语言并持久化到 localStorage */
export function setAppLocale(next: AppLocale): AppLocale {
  setLocale(next, { reload: false })
  return next
}

/** 在简体中文与英文之间无刷新切换 */
export function toggleAppLocale(): AppLocale {
  return setAppLocale(activeLocale.value === 'zh-CN' ? 'en-US' : 'zh-CN')
}
