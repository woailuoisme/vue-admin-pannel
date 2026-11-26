<script setup lang="ts">
import { computed } from 'vue'
import { Check, Copy } from '@lucide/vue'
import { useClipboard } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from 'cn'

const props = withDefaults(
  defineProps<{
    label?: string
    hint?: string
    tooltip?: string
    copyable?: boolean | 'hover'
    copyValue?: string
    align?: 'start' | 'center' | 'end'
    hideLabel?: boolean
  }>(),
  {
    label: undefined,
    hint: undefined,
    tooltip: undefined,
    copyable: false,
    copyValue: undefined,
    align: 'start',
    hideLabel: false,
  },
)

const { t } = useI18n()
const { copy, copied } = useClipboard({ copiedDuring: 1500, legacy: true })

const alignClass = computed(() =>
  props.align === 'end'
    ? 'items-end text-right'
    : props.align === 'center'
      ? 'items-center text-center'
      : 'items-start text-left',
)

const showCopyButton = computed(() => Boolean(props.copyable && props.copyValue))

async function handleCopy() {
  if (!props.copyValue) return
  try {
    await copy(props.copyValue)
    notify.success(t('table.copyable.copied'))
  } catch {
    notify.error(t('table.copyable.failed'))
  }
}
</script>

<template>
  <div :class="cn('flex min-w-0 flex-col gap-1', alignClass)">
    <div v-if="!hideLabel && (label || hint)" class="flex items-center gap-2">
      <dt class="text-xs font-medium text-muted-foreground">{{ label }}</dt>
      <span v-if="hint" class="text-[11px] text-muted-foreground/80">{{ hint }}</span>
    </div>

    <dd class="group/entry inline-flex max-w-full items-center gap-1.5 text-sm text-foreground">
      <TooltipProvider v-if="tooltip" :delay-duration="250">
        <Tooltip>
          <TooltipTrigger as-child>
            <span class="inline-flex max-w-full items-center gap-1.5">
              <slot />
            </span>
          </TooltipTrigger>
          <TooltipContent>{{ tooltip }}</TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <slot v-else />

      <button
        v-if="showCopyButton"
        type="button"
        :aria-label="t('table.copyable.copyAria', { value: copyValue })"
        :class="
          cn(
            'inline-flex shrink-0 items-center rounded p-0.5 text-muted-foreground transition-opacity hover:bg-muted hover:text-foreground',
            copyable === 'hover' &&
              'opacity-0 group-hover/entry:opacity-100 focus-visible:opacity-100',
          )
        "
        @click.stop="handleCopy"
      >
        <Check v-if="copied" class="size-3 text-emerald-500" />
        <Copy v-else class="size-3" />
      </button>
    </dd>
  </div>
</template>
