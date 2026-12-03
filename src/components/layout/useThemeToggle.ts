import { computed } from 'vue'
import { useColorMode } from '@vueuse/core'

export type ThemeMode = 'light' | 'dark' | 'auto'

/**
 * 全局暗色/亮色主题切换组合式函数，供顶栏偏好设置、命令面板与个人设置页共用。
 */
export function useThemeToggle() {
  const mode = useColorMode()
  const isDark = computed(() => mode.state.value === 'dark')

  function setThemeMode(next: ThemeMode) {
    mode.value = next
  }

  function toggleTheme() {
    mode.value = isDark.value ? 'light' : 'dark'
  }

  return {
    mode,
    isDark,
    setThemeMode,
    toggleTheme,
  }
}
