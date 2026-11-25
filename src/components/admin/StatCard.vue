<script setup lang="ts">
import type { Component } from 'vue'
import { computed } from 'vue'
import { TrendingDown, TrendingUp } from '@lucide/vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'

const props = defineProps<{
  title: string
  value: string
  subtitle?: string
  deltaPct?: number
  icon?: Component
}>()

const isPositive = computed(() => (props.deltaPct ?? 0) >= 0)
const deltaLabel = computed(() => {
  if (props.deltaPct == null) return ''
  const sign = props.deltaPct > 0 ? '+' : ''
  return `${sign}${props.deltaPct}%`
})
</script>

<template>
  <Card>
    <CardHeader class="flex flex-row items-center justify-between pb-2">
      <CardDescription>
        {{ title }}
      </CardDescription>
      <component :is="icon" v-if="icon" class="size-4 text-muted-foreground" />
    </CardHeader>
    <CardContent class="flex flex-col gap-2">
      <div class="text-2xl font-bold tracking-tight tabular-nums">
        {{ value }}
      </div>
      <div class="flex items-center gap-2 text-xs text-muted-foreground">
        <Badge v-if="deltaPct != null" :variant="isPositive ? 'secondary' : 'destructive'">
          <TrendingUp v-if="isPositive" />
          <TrendingDown v-else />
          <span class="tabular-nums">{{ deltaLabel }}</span>
        </Badge>
        <span v-if="subtitle">{{ subtitle }}</span>
      </div>
    </CardContent>
  </Card>
</template>
