<script setup lang="ts">
import { Languages, Moon, Sun } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { toggleAppLocale } from '@/locales'
import { useThemeToggle } from './useThemeToggle'

const { t, locale } = useI18n()
const { isDark, toggleTheme } = useThemeToggle()
</script>

<template>
  <div class="flex items-center gap-2">
    <SafeTooltip :content="t('actions.switchLocale')">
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
    </SafeTooltip>
    <SafeTooltip :content="isDark ? t('actions.lightMode') : t('actions.darkMode')">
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
    </SafeTooltip>
  </div>
</template>
