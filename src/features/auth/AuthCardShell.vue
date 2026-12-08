<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import { motion, useAnimate, useReducedMotion } from 'motion-v'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

const {
  title,
  description,
  errorSignal = null,
} = defineProps<{
  title: string
  description: string
  errorSignal?: unknown
}>()

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1]

const cardEl = useTemplateRef<HTMLDivElement>('cardEl')
const [, animateCard] = useAnimate()
const prefersReducedMotion = useReducedMotion()

watch(
  () => errorSignal,
  (error) => {
    if (!error || prefersReducedMotion.value || !cardEl.value) return
    void animateCard(cardEl.value, { x: [0, -9, 9, -6, 6, -3, 0] }, { duration: 0.45 })
  },
)
</script>

<template>
  <div ref="cardEl">
    <motion.div
      :initial="{ opacity: 0, y: 18, scale: 0.985 }"
      :animate="{ opacity: 1, y: 0, scale: 1 }"
      :transition="{ type: 'spring', stiffness: 300, damping: 28, mass: 0.9 }"
    >
      <Card>
        <CardHeader class="border-b text-center">
          <CardTitle class="text-xl">{{ title }}</CardTitle>
          <CardDescription>{{ description }}</CardDescription>
        </CardHeader>

        <CardContent>
          <motion.div
            :initial="{ opacity: 0, y: 8 }"
            :animate="{ opacity: 1, y: 0 }"
            :transition="{ duration: 0.4, delay: 0.12, ease: EASE_OUT }"
          >
            <slot />
          </motion.div>
        </CardContent>

        <motion.div
          v-if="$slots.footer"
          :initial="{ opacity: 0, y: 8 }"
          :animate="{ opacity: 1, y: 0 }"
          :transition="{ duration: 0.4, delay: 0.2, ease: EASE_OUT }"
        >
          <CardFooter class="flex flex-col items-stretch gap-3">
            <slot name="footer" />
          </CardFooter>
        </motion.div>
      </Card>
    </motion.div>
  </div>
</template>
