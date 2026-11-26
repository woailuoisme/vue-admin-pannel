<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, Info } from '@lucide/vue'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { cn } from 'cn'
import { resolveLabel, resolveSpanClass } from '../factories'
import type { FormCalloutConfig } from '../types'

const props = defineProps<{
  config: FormCalloutConfig
}>()

const titleText = computed(() => resolveLabel(props.config.title))
const descText = computed(() => resolveLabel(props.config.description))
const spanClass = computed(() => resolveSpanClass(props.config.columnSpan))
const iconComp = computed(
  () => props.config.icon ?? (props.config.variant === 'destructive' ? AlertCircle : Info),
)
</script>

<template>
  <Alert :variant="config.variant ?? 'default'" :class="cn('col-span-full', spanClass)">
    <component :is="iconComp" />
    <AlertTitle>{{ titleText }}</AlertTitle>
    <AlertDescription v-if="descText">{{ descText }}</AlertDescription>
  </Alert>
</template>
