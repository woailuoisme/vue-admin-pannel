<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '@/lib/layout-grid'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from 'cn'
import type { FormSectionConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const { config } = defineProps<{
  config: FormSectionConfig
}>()

const open = shallowRef(config.defaultOpen ?? true)
const headingText = computed(() => resolveLabel(config.heading))
const descText = computed(() => resolveLabel(config.description))
const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? 1))
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
</script>

<template>
  <Card :class="cn('@container col-span-full', spanClass, config.compact && 'gap-3 py-4')">
    <Collapsible v-if="config.collapsible" v-model:open="open">
      <CardHeader
        :class="cn('flex flex-row items-center justify-between gap-2', config.compact && 'px-4')"
      >
        <div class="flex min-w-0 items-start gap-2.5">
          <component
            :is="config.icon"
            v-if="config.icon"
            class="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div class="flex min-w-0 flex-col gap-1">
            <CardTitle v-if="headingText" class="text-base">{{ headingText }}</CardTitle>
            <CardDescription v-if="descText">{{ descText }}</CardDescription>
          </div>
        </div>
        <CollapsibleTrigger as-child>
          <Button type="button" variant="ghost" size="icon-sm">
            <ChevronDown class="transition-transform" :class="{ '-rotate-90': !open }" />
          </Button>
        </CollapsibleTrigger>
      </CardHeader>
      <CollapsibleContent>
        <CardContent :class="cn('grid gap-4', config.compact && 'gap-3 px-4', gridClass)">
          <SchemaNodeRenderer
            v-for="(child, idx) in config.children"
            :key="child.key ?? idx"
            :node="child"
          />
        </CardContent>
      </CollapsibleContent>
    </Collapsible>

    <template v-else>
      <CardHeader
        v-if="headingText || descText || config.icon"
        :class="cn(config.compact && 'px-4')"
      >
        <div class="flex items-start gap-2.5">
          <component
            :is="config.icon"
            v-if="config.icon"
            class="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div class="flex min-w-0 flex-col gap-1">
            <CardTitle v-if="headingText" class="text-base">{{ headingText }}</CardTitle>
            <CardDescription v-if="descText">{{ descText }}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent :class="cn('grid gap-4', config.compact && 'gap-3 px-4', gridClass)">
        <SchemaNodeRenderer
          v-for="(child, idx) in config.children"
          :key="child.key ?? idx"
          :node="child"
        />
      </CardContent>
    </template>
  </Card>
</template>
