<script setup lang="ts">
import { injectTooltipProviderContext, type TooltipContentProps } from 'reka-ui'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

const {
  content = undefined,
  side = undefined,
  disabled = false,
  delayDuration = 200,
} = defineProps<{
  content?: string
  side?: TooltipContentProps['side']
  disabled?: boolean
  delayDuration?: number
}>()

// 应用根部（App.vue / DataTableRoot）已有 TooltipProvider 时直接复用，
// 仅在单元测试或脱离根容器独立挂载时按需补齐外层 Provider，避免重复实例化且防止运行时报错。
const canRenderTooltip = typeof ResizeObserver !== 'undefined'
const parentProvider = injectTooltipProviderContext(null)
const hasProvider = Boolean(parentProvider)
</script>

<template>
  <slot v-if="disabled || !content || !canRenderTooltip" />
  <Tooltip v-else-if="hasProvider">
    <TooltipTrigger as-child>
      <slot />
    </TooltipTrigger>
    <TooltipContent :side="side">{{ content }}</TooltipContent>
  </Tooltip>
  <TooltipProvider v-else :delay-duration="delayDuration" ignore-non-keyboard-focus>
    <Tooltip>
      <TooltipTrigger as-child>
        <slot />
      </TooltipTrigger>
      <TooltipContent :side="side">{{ content }}</TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>
