<script setup lang="ts">
import { RouterView } from 'vue-router'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useRealtimeBridge } from '@/composables/useRealtimeBridge'
import { useThemeToggle } from '@/composables/useThemeToggle'

useThemeToggle()
useRealtimeBridge()
</script>

<template>
  <TooltipProvider :delay-duration="200" ignore-non-keyboard-focus>
    <RouterView />
    <Toaster position="top-right" rich-colors />
  </TooltipProvider>
</template>
