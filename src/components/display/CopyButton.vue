<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { SafeTooltip } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { useCopyWithToast } from '@/composables/useCopyWithToast'
import { cn } from 'cn'
import type { CopyableMode } from './status-tone'
import { m } from '@/paraglide/messages'

const {
  text,
  mode = 'always',
  customMessage = undefined,
} = defineProps<{
  text: string
  mode?: CopyableMode
  customMessage?: string
}>()

const { copyText, copied } = useCopyWithToast(1500)

async function handleCopy(event: MouseEvent) {
  event.stopPropagation()
  await copyText(text, customMessage)
}
</script>

<template>
  <SafeTooltip :content="copied ? m.table_copyable_copied() : m.table_copyable_copy_tooltip()">
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      :aria-label="m.table_copyable_copy_aria({ value: text })"
      :class="
        cn(
          'size-5 shrink-0',
          copied
            ? 'text-primary opacity-100'
            : mode === 'hover'
              ? 'text-muted-foreground opacity-0 group-hover/cell:opacity-100 group-hover/entry:opacity-100 focus-visible:opacity-100'
              : 'text-muted-foreground',
        )
      "
      @click="handleCopy"
    >
      <Check v-if="copied" />
      <Copy v-else />
    </Button>
  </SafeTooltip>
</template>
