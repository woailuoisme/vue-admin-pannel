import { createI18n } from 'vue-i18n'
import enUS from './en-US'
import zhCN from './zh-CN'

const LOCALE_KEY = 'vue-admin:locale'

function getInitialLocale(): 'zh-CN' | 'en-US' {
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

export function toggleAppLocale(): 'zh-CN' | 'en-US' {
  const next = i18n.global.locale.value === 'zh-CN' ? 'en-US' : 'zh-CN'
  i18n.global.locale.value = next
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LOCALE_KEY, next)
  }
  return next
}
