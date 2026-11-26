<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from 'cn'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '../factories'
import type { FormSectionConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'

const props = defineProps<{
  config: FormSectionConfig
}>()

const open = shallowRef(props.config.defaultOpen ?? true)
const headingText = computed(() => resolveLabel(props.config.heading))
const descText = computed(() => resolveLabel(props.config.description))
const gridClass = computed(() => resolveGridColumnsClass(props.config.columns ?? 1))
const spanClass = computed(() => resolveSpanClass(props.config.columnSpan))
</script>

<template>
  <Card :class="cn('col-span-full', spanClass)">
    <Collapsible v-if="config.collapsible" v-model:open="open">
      <CardHeader class="flex flex-row items-center justify-between gap-2">
        <div class="flex flex-col gap-1">
          <CardTitle v-if="headingText" class="text-base">{{ headingText }}</CardTitle>
          <CardDescription v-if="descText">{{ descText }}</CardDescription>
        </div>
        <CollapsibleTrigger as-child>
          <Button type="button" variant="ghost" size="icon-sm">
            <ChevronDown class="transition-transform" :class="{ '-rotate-90': !open }" />
          </Button>
        </CollapsibleTrigger>
      </CardHeader>
      <CollapsibleContent>
        <CardContent :class="cn('grid gap-4', gridClass)">
          <SchemaNodeRenderer
            v-for="(child, idx) in config.children"
            :key="child.key ?? idx"
            :node="child"
          />
        </CardContent>
      </CollapsibleContent>
    </Collapsible>

    <template v-else>
      <CardHeader v-if="headingText || descText">
        <CardTitle v-if="headingText" class="text-base">{{ headingText }}</CardTitle>
        <CardDescription v-if="descText">{{ descText }}</CardDescription>
      </CardHeader>
      <CardContent :class="cn('grid gap-4', gridClass)">
        <SchemaNodeRenderer
          v-for="(child, idx) in config.children"
          :key="child.key ?? idx"
          :node="child"
        />
      </CardContent>
    </template>
  </Card>
</template>
