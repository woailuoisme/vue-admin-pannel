<script setup lang="ts" generic="TContext = unknown">
import { computed, shallowRef, watch, type Component } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronDown } from '@lucide/vue'
import { ActionGroup, type ActionDef } from '@/components/action'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  resolveGridColumnsClass,
  resolveSpanClass,
  type LayoutColumnSpan,
  type LayoutGridColumns,
} from '@/lib/layout-grid'
import { cn } from 'cn'
import { m } from '@/paraglide/messages'

const open = defineModel<boolean>('open')

const {
  title = undefined,
  description = undefined,
  icon = undefined,
  collapsible = false,
  defaultOpen = true,
  compact = false,
  columns = 1,
  columnSpan = undefined,
  headerActions = undefined,
  actionContext = undefined,
  class: className = undefined,
} = defineProps<{
  title?: string
  description?: string
  icon?: Component
  collapsible?: boolean
  defaultOpen?: boolean
  compact?: boolean
  columns?: LayoutGridColumns
  columnSpan?: LayoutColumnSpan
  headerActions?: readonly ActionDef<TContext>[]
  actionContext?: TContext
  class?: string
}>()

const uncontrolledOpen = shallowRef(defaultOpen)

watch(
  () => defaultOpen,
  (next) => {
    uncontrolledOpen.value = next
  },
)

const isOpen = computed({
  get: () => open.value ?? uncontrolledOpen.value,
  set: (value: boolean) => {
    uncontrolledOpen.value = value
    open.value = value
  },
})

const [DefineSectionHeader, ReuseSectionHeader] = createReusableTemplate()
const [DefineSectionBody, ReuseSectionBody] = createReusableTemplate()

const gridClass = computed(() => resolveGridColumnsClass(columns))
const spanClass = computed(() => resolveSpanClass(columnSpan))
const hasHeaderActions = computed(() => Boolean(headerActions?.length))
const toggleAriaLabel = computed(() =>
  isOpen.value ? m.table_grouping_collapse_group() : m.table_grouping_expand_group(),
)
</script>

<template>
  <DefineSectionHeader>
    <CardHeader>
      <div class="flex min-w-0 items-start gap-2.5">
        <component :is="icon" v-if="icon" class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="flex min-w-0 flex-col gap-1">
          <CardTitle v-if="title" class="text-base">{{ title }}</CardTitle>
          <CardDescription v-if="description">{{ description }}</CardDescription>
        </div>
      </div>

      <CardAction
        v-if="hasHeaderActions || $slots['header-actions'] || collapsible"
        class="flex shrink-0 items-center gap-2 self-center"
      >
        <slot name="header-actions" />
        <ActionGroup v-if="hasHeaderActions" :actions="headerActions!" :context="actionContext as TContext" />
        <CollapsibleTrigger v-if="collapsible" as-child>
          <Button type="button" variant="ghost" size="icon-sm" :aria-label="toggleAriaLabel">
            <ChevronDown :class="cn('transition-transform', !isOpen && '-rotate-90')" />
          </Button>
        </CollapsibleTrigger>
      </CardAction>
    </CardHeader>
  </DefineSectionHeader>

  <DefineSectionBody>
    <CardContent :class="cn('grid gap-4', compact && 'gap-3', gridClass)">
      <slot />
    </CardContent>
  </DefineSectionBody>

  <Card :size="compact ? 'sm' : 'default'" :class="cn('@container col-span-full', spanClass, className)">
    <Collapsible v-if="collapsible" v-model:open="isOpen">
      <ReuseSectionHeader />
      <CollapsibleContent>
        <ReuseSectionBody />
      </CollapsibleContent>
    </Collapsible>

    <template v-else>
      <ReuseSectionHeader v-if="title || description || icon || hasHeaderActions || $slots['header-actions']" />
      <ReuseSectionBody />
    </template>
  </Card>
</template>
