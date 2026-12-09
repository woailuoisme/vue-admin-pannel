import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { isThemePreset, THEME_PRESET_STORAGE_KEY, useThemeToggle } from '@/composables/useThemeToggle'

describe('useThemeToggle (shared composable)', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.classList.remove('dark')
  })

  afterEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.classList.remove('dark')
  })

  it('validates theme preset values strictly with isThemePreset', () => {
    expect(isThemePreset('default')).toBe(true)
    expect(isThemePreset('claude')).toBe(true)
    expect(isThemePreset('supabase')).toBe(true)
    expect(isThemePreset('twitter')).toBe(true)
    expect(isThemePreset('unknown-preset')).toBe(false)
    expect(isThemePreset(null)).toBe(false)
  })

  it('shares a single reactive instance across mounted callers and falls back on invalid persisted presets', async () => {
    localStorage.setItem(THEME_PRESET_STORAGE_KEY, 'corrupted-preset')

    let first!: ReturnType<typeof useThemeToggle>
    let second!: ReturnType<typeof useThemeToggle>

    const FirstHost = defineComponent({
      setup() {
        first = useThemeToggle()
        return () => null
      },
    })
    const SecondHost = defineComponent({
      setup() {
        second = useThemeToggle()
        return () => null
      },
    })

    const w1 = mount(FirstHost)
    const w2 = mount(SecondHost)
    await flushPromises()

    expect(first).toBe(second)
    expect(first.preset.value).toBe('default')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)

    first.setThemePreset('claude')
    await flushPromises()
    expect(second.preset.value).toBe('claude')
    expect(document.documentElement.dataset.theme).toBe('claude')
    expect(localStorage.getItem(THEME_PRESET_STORAGE_KEY)).toBe('claude')

    second.setThemeMode('dark')
    await flushPromises()
    expect(first.mode.value).toBe('dark')
    expect(first.isDark.value).toBe(true)

    first.toggleTheme()
    await flushPromises()
    expect(second.isDark.value).toBe(false)

    second.setThemePreset('default')
    await flushPromises()
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)

    w1.unmount()
    w2.unmount()
  })
})
