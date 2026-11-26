<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useColorMode } from '@vueuse/core'
import { Check, Languages, Monitor, Moon, Sun } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { cn } from 'cn'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { setAppLocale, type AppLocale } from '@/locales'

type ThemeChoice = 'light' | 'dark' | 'auto'

const { t, locale } = useI18n()
const colorMode = useColorMode()

const themeOptions = computed<readonly { value: ThemeChoice; label: string; icon: Component }[]>(
  () => [
    { value: 'light', label: t('profile.themeLight'), icon: Sun },
    { value: 'dark', label: t('profile.themeDark'), icon: Moon },
    { value: 'auto', label: t('profile.themeSystem'), icon: Monitor },
  ],
)

const languageOptions = computed<readonly { value: AppLocale; label: string }[]>(() => [
  { value: 'zh-CN', label: t('profile.languageZh') },
  { value: 'en-US', label: t('profile.languageEn') },
])

function onThemeChange(next: unknown) {
  if (next === 'light' || next === 'dark' || next === 'auto') {
    colorMode.value = next
  }
}

function onLocaleChange(next: unknown) {
  if (next === 'zh-CN' || next === 'en-US') {
    setAppLocale(next)
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>{{ t('profile.preferencesTitle') }}</CardTitle>
      <CardDescription>{{ t('profile.preferencesDescription') }}</CardDescription>
    </CardHeader>

    <CardContent class="flex flex-col gap-6">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <h3 class="text-sm font-medium">{{ t('profile.themeLabel') }}</h3>
          <p class="text-xs text-muted-foreground">{{ t('profile.themeDescription') }}</p>
        </div>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="colorMode"
          class="grid w-full grid-cols-1 gap-3 sm:grid-cols-3"
          @update:model-value="onThemeChange"
        >
          <ToggleGroupItem
            v-for="item in themeOptions"
            :key="item.value"
            :value="item.value"
            :class="
              cn(
                'h-auto w-full justify-between rounded-lg p-3.5 text-left',
                colorMode === item.value && 'border-primary bg-accent text-accent-foreground',
              )
            "
          >
            <span class="flex items-center gap-2.5 font-medium">
              <component :is="item.icon" class="size-4 text-muted-foreground" />
              {{ item.label }}
            </span>
            <Check v-if="colorMode === item.value" class="size-4 text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <Separator />

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <h3 class="text-sm font-medium">{{ t('profile.languageLabel') }}</h3>
          <p class="text-xs text-muted-foreground">{{ t('profile.languageDescription') }}</p>
        </div>

        <ToggleGroup
          type="single"
          variant="outline"
          :spacing="3"
          :model-value="locale"
          class="grid w-full grid-cols-1 gap-3 sm:grid-cols-2"
          @update:model-value="onLocaleChange"
        >
          <ToggleGroupItem
            v-for="item in languageOptions"
            :key="item.value"
            :value="item.value"
            :class="
              cn(
                'h-auto w-full justify-between rounded-lg p-3.5 text-left',
                locale === item.value && 'border-primary bg-accent text-accent-foreground',
              )
            "
          >
            <span class="flex items-center gap-2.5 font-medium">
              <Languages class="size-4 text-muted-foreground" />
              {{ item.label }}
            </span>
            <Check v-if="locale === item.value" class="size-4 text-primary" />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </CardContent>
  </Card>
</template>
