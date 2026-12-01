<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronDown } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ActionGroup } from '@/components/action'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '@/lib/layout-grid'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from 'cn'
import { RenderSchemaNode, useSchemaActionContext, useSchemaDefaultColumns } from '../context'
import type { SchemaSectionConfig } from '../types'

const { config } = defineProps<{
  config: SchemaSectionConfig
}>()

const { t } = useI18n()
const defaultColumns = useSchemaDefaultColumns(1)
const open = shallowRef(config.defaultOpen ?? true)
const [DefineSectionHeader, ReuseSectionHeader] = createReusableTemplate()
const [DefineSectionBody, ReuseSectionBody] = createReusableTemplate()

watch(
  () => config.defaultOpen,
  (next) => {
    if (next !== undefined) {
      open.value = next
    }
  },
)

const getActionContext = useSchemaActionContext()
const actionContext = computed(() => getActionContext())
const headingText = computed(() => resolveLabel(config.heading))
const descText = computed(() => resolveLabel(config.description))
const gridClass = computed(() => resolveGridColumnsClass(config.columns ?? defaultColumns))
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
const hasHeaderActions = computed(() => Boolean(config.headerActions?.length))
const toggleAriaLabel = computed(() =>
  t(open.value ? 'table.grouping.collapseGroup' : 'table.grouping.expandGroup'),
)
</script>

<template>
  <DefineSectionHeader>
    <CardHeader
      :class="
        cn(
          (config.collapsible || hasHeaderActions) &&
            'flex flex-row items-center justify-between gap-2',
          config.compact && 'px-4',
        )
      "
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
      <div v-if="hasHeaderActions || config.collapsible" class="flex shrink-0 items-center gap-2">
        <ActionGroup
          v-if="hasHeaderActions"
          :actions="config.headerActions!"
          :context="actionContext"
        />
        <CollapsibleTrigger v-if="config.collapsible" as-child>
          <Button type="button" variant="ghost" size="icon-sm" :aria-label="toggleAriaLabel">
            <ChevronDown class="transition-transform" :class="{ '-rotate-90': !open }" />
          </Button>
        </CollapsibleTrigger>
      </div>
    </CardHeader>
  </DefineSectionHeader>

  <DefineSectionBody>
    <CardContent :class="cn('grid gap-4', config.compact && 'gap-3 px-4', gridClass)">
      <RenderSchemaNode
        v-for="(child, idx) in config.children"
        :key="child.key ?? idx"
        :node="child"
      />
    </CardContent>
  </DefineSectionBody>

  <Card :class="cn('@container col-span-full', spanClass, config.compact && 'gap-3 py-4')">
    <Collapsible v-if="config.collapsible" v-model:open="open">
      <ReuseSectionHeader />
      <CollapsibleContent>
        <ReuseSectionBody />
      </CollapsibleContent>
    </Collapsible>

    <template v-else>
      <ReuseSectionHeader v-if="headingText || descText || config.icon || hasHeaderActions" />
      <ReuseSectionBody />
    </template>
  </Card>
</template>
