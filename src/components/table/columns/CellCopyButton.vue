<script setup lang="ts">
import { onScopeDispose, shallowRef } from 'vue'
import { Check, Copy } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { cn } from 'cn'
import { copyTextWithToast, type CopyableMode } from './cell-wrapper'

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
const copied = shallowRef(false)
let timerId: ReturnType<typeof setTimeout> | null = null

onScopeDispose(() => {
  if (timerId !== null) {
    clearTimeout(timerId)
    timerId = null
  }
})

async function handleCopy(event: MouseEvent) {
  event.stopPropagation()
  const ok = await copyTextWithToast(text, customMessage)
  if (!ok) return
  copied.value = true
  if (timerId !== null) {
    clearTimeout(timerId)
  }
  timerId = setTimeout(() => {
    copied.value = false
    timerId = null
  }, 1500)
}
</script>

<template>
  <button
    type="button"
    :aria-label="t('table.copyable.copyAria', { value: text })"
    :title="copied ? t('table.copyable.copied') : t('table.copyable.copyTooltip')"
    :class="
      cn(
        'inline-flex shrink-0 items-center rounded p-0.5 transition-all hover:bg-muted hover:text-foreground',
        copied
          ? 'text-primary opacity-100'
          : mode === 'hover'
            ? 'text-muted-foreground opacity-0 group-hover/cell:opacity-100 focus-visible:opacity-100'
            : 'text-muted-foreground',
      )
    "
    @click="handleCopy"
  >
    <Check v-if="copied" class="size-3" />
    <Copy v-else class="size-3" />
  </button>
</template>
