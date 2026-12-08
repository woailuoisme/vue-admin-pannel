<script setup lang="ts">
import { RouterView } from 'vue-router'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useThemeToggle } from '@/components/layout'
import { useRealtimeBridge } from '@/composables/useRealtimeBridge'

useThemeToggle()
useRealtimeBridge()
</script>

<template>
  <TooltipProvider :delay-duration="200" ignore-non-keyboard-focus>
    <RouterView />
    <Toaster position="top-right" rich-colors />
  </TooltipProvider>
</template>
