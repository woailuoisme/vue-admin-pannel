<script setup lang="ts">
import { MotionConfig, motion } from 'motion-v'
import { RouterView } from 'vue-router'
import { AppPreferencesActions } from '@/components/layout'
</script>

<template>
  <MotionConfig reduced-motion="user">
    <div
      class="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-muted/40 p-6"
    >
      <div class="pointer-events-none absolute inset-0" aria-hidden="true">
        <motion.div
          class="absolute -top-40 -left-32 size-[34rem] rounded-full bg-primary/10 blur-3xl"
          :initial="{ x: 0, y: 0, scale: 1 }"
          :animate="{ x: [0, 28, 0], y: [0, -18, 0], scale: [1, 1.06, 1] }"
          :transition="{ duration: 22, repeat: Infinity, ease: 'easeInOut' }"
        />
        <motion.div
          class="absolute -right-40 -bottom-48 size-[38rem] rounded-full bg-foreground/5 blur-3xl"
          :initial="{ x: 0, y: 0, scale: 1 }"
          :animate="{ x: [0, -24, 0], y: [0, 16, 0], scale: [1, 1.04, 1] }"
          :transition="{ duration: 26, repeat: Infinity, ease: 'easeInOut' }"
        />
      </div>

      <div class="absolute top-4 right-4 z-20">
        <AppPreferencesActions />
      </div>

      <div class="relative z-10 w-full max-w-md">
        <RouterView />
      </div>
    </div>
  </MotionConfig>
</template>
