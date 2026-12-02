<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { usePreferredReducedMotion, useWindowScroll } from '@vueuse/core'
import { ArrowUp } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import SafeTooltip from './SafeTooltip.vue'

const { threshold = 320, class: className = undefined } = defineProps<{
  threshold?: number
  class?: HTMLAttributes['class']
}>()

const { t } = useI18n()
const { y } = useWindowScroll()
const preferredMotion = usePreferredReducedMotion()

const visible = computed(() => y.value >= threshold)
const scrollBehavior = computed<ScrollBehavior>(() => (preferredMotion.value === 'reduce' ? 'auto' : 'smooth'))

function handleScrollTop() {
  window.scrollTo({ top: 0, behavior: scrollBehavior.value })
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-2 opacity-0"
    enter-to-class="translate-y-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="translate-y-0 opacity-100"
    leave-to-class="translate-y-2 opacity-0"
  >
    <div v-if="visible" data-slot="back-to-top" :class="cn('fixed right-6 bottom-6 z-20 print:hidden', className)">
      <SafeTooltip :content="t('actions.backToTop')" side="left">
        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          :aria-label="t('actions.backToTop')"
          class="rounded-full bg-background/90 shadow-sm backdrop-blur-sm"
          @click="handleScrollTop"
        >
          <ArrowUp />
        </Button>
      </SafeTooltip>
    </div>
  </Transition>
</template>
