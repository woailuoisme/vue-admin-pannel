<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, Info } from '@lucide/vue'
import { resolveSpanClass } from '@/lib/layout-grid'
import { resolveLabel } from '@/lib/reactive'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { cn } from 'cn'
import type { SchemaCalloutConfig } from '../types'

const { config } = defineProps<{
  config: SchemaCalloutConfig
}>()

const titleText = computed(() => resolveLabel(config.title))
const descText = computed(() => resolveLabel(config.description))
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
const iconComp = computed(() => config.icon ?? (config.variant === 'destructive' ? AlertCircle : Info))
</script>

<template>
  <Alert :variant="config.variant ?? 'default'" :class="cn('col-span-full', spanClass)">
    <component :is="iconComp" />
    <AlertTitle>{{ titleText }}</AlertTitle>
    <AlertDescription v-if="descText">{{ descText }}</AlertDescription>
  </Alert>
</template>
