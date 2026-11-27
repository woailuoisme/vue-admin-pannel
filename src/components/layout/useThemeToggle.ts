import { computed } from 'vue'
import { useColorMode } from '@vueuse/core'

/**
 * 全局暗色/亮色主题切换组合式函数，供顶栏偏好设置与命令面板共用。
 */
export function useThemeToggle() {
  const mode = useColorMode()
  const isDark = computed(() => mode.state.value === 'dark')

  function toggleTheme() {
    mode.value = isDark.value ? 'light' : 'dark'
  }

  return {
    isDark,
    toggleTheme,
  }
}
