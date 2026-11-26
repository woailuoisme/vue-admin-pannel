<script setup lang="ts">
import { computed } from 'vue'
import { useColorMode } from '@vueuse/core'
import { Languages, Moon, Sun } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { toggleAppLocale } from '@/locales'

const mode = useColorMode()
const { t, locale } = useI18n()

const isDark = computed(() => mode.state.value === 'dark')

function toggleTheme() {
  mode.value = isDark.value ? 'light' : 'dark'
}
</script>

<template>
  <div class="flex items-center gap-2">
    <Button
      type="button"
      variant="ghost"
      size="sm"
      :aria-label="t('actions.switchLocale')"
      @click="toggleAppLocale"
    >
      <Languages data-icon="inline-start" />
      {{ locale === 'zh-CN' ? 'EN' : '中文' }}
    </Button>
    <Button
      type="button"
      variant="ghost"
      size="icon"
      :aria-label="isDark ? t('actions.lightMode') : t('actions.darkMode')"
      @click="toggleTheme"
    >
      <Sun v-if="isDark" />
      <Moon v-else />
    </Button>
  </div>
</template>
