import { createI18n } from 'vue-i18n'
import enUS from './en-US'
import zhCN from './zh-CN'

export type AppLocale = 'zh-CN' | 'en-US'

const LOCALE_KEY = 'vue-admin:locale'

function getInitialLocale(): AppLocale {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(LOCALE_KEY)
    if (saved === 'en-US' || saved === 'zh-CN') {
      return saved
    }
  }
  return 'zh-CN'
}

export const i18n = createI18n({
  legacy: false,
  locale: getInitialLocale(),
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
    'en-US': enUS,
  },
})

export function setAppLocale(next: AppLocale): AppLocale {
  i18n.global.locale.value = next
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LOCALE_KEY, next)
  }
  return next
}

export function toggleAppLocale(): AppLocale {
  return setAppLocale(i18n.global.locale.value === 'zh-CN' ? 'en-US' : 'zh-CN')
}
