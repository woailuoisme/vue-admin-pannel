import { computed, shallowReadonly, watchEffect } from 'vue'
import { createSharedComposable, useColorMode, useStorage } from '@vueuse/core'
import { m } from '@/paraglide/messages'

export type ThemeMode = 'light' | 'dark' | 'auto'
export type ThemePreset = 'default' | 'claude' | 'supabase' | 'twitter'

export interface ThemePresetMeta {
  value: ThemePreset
  label: () => string
  /** 背景 / 主色 / 辅色三色预览色板 */
  swatches: readonly [string, string, string]
}

export const THEME_PRESET_STORAGE_KEY = 'vue-admin:theme-preset'

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    value: 'default',
    label: () => m.theme_presets_default(),
    swatches: ['oklch(0.967 0.001 286.375)', 'oklch(0.511 0.096 186.391)', 'oklch(0.704 0.14 182.503)'],
  },
  {
    value: 'claude',
    label: () => m.theme_presets_claude(),
    swatches: ['oklch(0.9341 0.0153 90.239)', 'oklch(0.6171 0.1375 39.0427)', 'oklch(0.6898 0.1581 290.4107)'],
  },
  {
    value: 'supabase',
    label: () => m.theme_presets_supabase(),
    swatches: ['oklch(0.9461 0 0)', 'oklch(0.5568 0.1355 155.812)', 'oklch(0.8348 0.1302 160.908)'],
  },
  {
    value: 'twitter',
    label: () => m.theme_presets_twitter(),
    swatches: ['oklch(0.9392 0.0166 250.8453)', 'oklch(0.6723 0.1606 244.9955)', 'oklch(0.1884 0.0128 248.5103)'],
  },
] as const

export const THEME_PRESET_VALUES: readonly ThemePreset[] = ['default', 'claude', 'supabase', 'twitter']

const VALID_THEME_PRESETS = new Set<string>(THEME_PRESET_VALUES)

export function isThemePreset(value: unknown): value is ThemePreset {
  return typeof value === 'string' && VALID_THEME_PRESETS.has(value)
}

function applyThemePresetAttribute(preset: ThemePreset) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (preset === 'default') {
    if (root.hasAttribute('data-theme')) {
      root.removeAttribute('data-theme')
    }
  } else if (root.dataset.theme !== preset) {
    root.dataset.theme = preset
  }
}

/**
 * 全局暗色/亮色与视觉主题预设切换共享单实例组合式，供根容器、顶栏偏好设置、命令面板与个人设置页共用。
 */
export const useThemeToggle = createSharedComposable(() => {
  const mode = useColorMode()
  const isDark = computed(() => mode.state.value === 'dark')

  const storedPreset = useStorage<string>(THEME_PRESET_STORAGE_KEY, 'default', undefined, {
    writeDefaults: false,
  })
  const preset = computed<ThemePreset>(() => (isThemePreset(storedPreset.value) ? storedPreset.value : 'default'))

  watchEffect(
    () => {
      applyThemePresetAttribute(preset.value)
    },
    { flush: 'sync' },
  )

  function setThemeMode(next: ThemeMode) {
    mode.value = next
  }

  function toggleTheme() {
    mode.value = isDark.value ? 'light' : 'dark'
  }

  function setThemePreset(next: ThemePreset) {
    storedPreset.value = next
  }

  return {
    mode: shallowReadonly(mode),
    isDark,
    setThemeMode,
    toggleTheme,
    preset,
    presets: THEME_PRESETS,
    setThemePreset,
  }
})
