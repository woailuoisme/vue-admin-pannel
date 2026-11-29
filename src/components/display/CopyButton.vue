<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { SafeTooltip } from '@/components/feedback'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { cn } from 'cn'
import type { CopyableMode } from './status-tone'

const {
  text,
  mode = 'always',
  customMessage = undefined,
} = defineProps<{
  text: string
  mode?: CopyableMode
  customMessage?: string
}>()

const { t } = useI18n()
const { copyText, copied } = useCopyWithToast(1500)

async function handleCopy(event: MouseEvent) {
  event.stopPropagation()
  await copyText(text, customMessage)
}
</script>

<template>
  <SafeTooltip :content="copied ? t('table.copyable.copied') : t('table.copyable.copyTooltip')">
    <button
      type="button"
      :aria-label="t('table.copyable.copyAria', { value: text })"
      :class="
        cn(
          'inline-flex shrink-0 items-center rounded p-0.5 transition-all hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          copied
            ? 'text-primary opacity-100'
            : mode === 'hover'
              ? 'text-muted-foreground opacity-0 group-hover/cell:opacity-100 group-hover/entry:opacity-100 focus-visible:opacity-100'
              : 'text-muted-foreground',
        )
      "
      @click="handleCopy"
    >
      <Check v-if="copied" class="size-3" />
      <Copy v-else class="size-3" />
    </button>
  </SafeTooltip>
</template>
