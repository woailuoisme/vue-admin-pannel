<script setup lang="ts">
import { createReusableTemplate } from '@vueuse/core'
import { ChevronDown, Filter } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from 'cn'
import TableFilterPanel from './TableFilterPanel.vue'
import { useFilterDraft } from './useFilterDraft'

const { placement = 'toolbar' } = defineProps<{
  placement?: 'toolbar' | 'above-content'
}>()

const { t } = useI18n()
const [DefineFilterPanel, ReuseFilterPanel] = createReusableTemplate<{ inline?: boolean }>()
const [DefineTriggerContent, ReuseTriggerContent] = createReusableTemplate()

const {
  open,
  inlineOpen,
  inlinePanelId,
  layout,
  allFilters,
  deferFilters,
  workingFilters,
  activeCount,
  setDeferFilters,
  setWorkingFilter,
  replaceWorkingFilters,
  applyDrafts,
  resetDrafts,
} = useFilterDraft()
</script>

<template>
  <DefineFilterPanel v-slot="{ inline }">
    <TableFilterPanel
      :filters="allFilters"
      :working-filters="workingFilters"
      :defer-filters="deferFilters"
      :inline="inline"
      @update:defer-filters="setDeferFilters"
      @update:filter="setWorkingFilter"
      @replace:filters="replaceWorkingFilters"
      @reset="resetDrafts"
      @apply="applyDrafts"
    />
  </DefineFilterPanel>

  <DefineTriggerContent>
    <Filter data-icon="inline-start" />
    <span>{{ t('table.filter') }}</span>
    <Badge v-if="activeCount > 0" variant="secondary">
      {{ activeCount }}
    </Badge>
  </DefineTriggerContent>

  <template v-if="allFilters.length > 0">
    <template v-if="placement === 'toolbar'">
      <Popover v-if="layout === 'dropdown'" v-model:open="open">
        <PopoverTrigger as-child>
          <Button type="button" variant="outline" size="sm">
            <ReuseTriggerContent />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" class="w-96 max-w-[calc(100vw-2rem)]">
          <ReuseFilterPanel />
        </PopoverContent>
      </Popover>

      <Dialog v-else-if="layout === 'modal'" v-model:open="open">
        <DialogTrigger as-child>
          <Button type="button" variant="outline" size="sm">
            <ReuseTriggerContent />
          </Button>
        </DialogTrigger>
        <DialogContent class="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{{ t('table.filter') }}</DialogTitle>
            <DialogDescription>{{ t('table.filterModalDescription') }}</DialogDescription>
          </DialogHeader>
          <ReuseFilterPanel inline />
        </DialogContent>
      </Dialog>

      <Button
        v-else-if="layout === 'above-content'"
        type="button"
        variant="outline"
        size="sm"
        :aria-expanded="inlineOpen"
        :aria-controls="inlinePanelId"
        :class="cn(inlineOpen && 'bg-accent text-accent-foreground')"
        @click="inlineOpen = !inlineOpen"
      >
        <ReuseTriggerContent />
        <ChevronDown
          data-icon="inline-end"
          :class="cn('transition-transform duration-200', inlineOpen && 'rotate-180')"
        />
      </Button>
    </template>

    <Collapsible
      v-else-if="placement === 'above-content' && layout === 'above-content'"
      v-model:open="inlineOpen"
    >
      <CollapsibleContent
        :id="inlinePanelId"
        class="overflow-hidden data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
      >
        <div class="rounded-lg border bg-card p-4">
          <ReuseFilterPanel inline />
        </div>
      </CollapsibleContent>
    </Collapsible>
  </template>
</template>
