<script setup lang="ts">
import type { VNodeChild } from 'vue'
import { SafeTooltip } from '@/components/feedback'
import { RenderVNode } from '@/components/display'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'

const { tooltip = undefined, hoverContent = undefined } = defineProps<{
  tooltip?: string
  hoverContent?: VNodeChild
}>()
</script>

<template>
  <HoverCard v-if="hoverContent" :open-delay="200" :close-delay="100">
    <HoverCardTrigger as-child>
      <span class="inline-flex max-w-full">
        <slot />
      </span>
    </HoverCardTrigger>
    <HoverCardContent class="w-72 text-xs">
      <RenderVNode :vnode="hoverContent" />
    </HoverCardContent>
  </HoverCard>

  <SafeTooltip v-else-if="tooltip" :content="tooltip">
    <span class="inline-flex max-w-full">
      <slot />
    </span>
  </SafeTooltip>

  <slot v-else />
</template>
