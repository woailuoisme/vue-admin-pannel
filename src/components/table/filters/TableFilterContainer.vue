<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronDown, Filter } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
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

const {
  open,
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

const collapsibleOpen = shallowRef(activeCount.value > 0)

watch(activeCount, (count) => {
  if (count > 0) {
    collapsibleOpen.value = true
  }
})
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

  <template v-if="allFilters.length > 0">
    <!-- Toolbar-based layouts: dropdown & modal -->
    <template v-if="placement === 'toolbar'">
      <Popover v-if="layout === 'dropdown'" v-model:open="open">
        <PopoverTrigger as-child>
          <Button variant="outline" size="sm">
            <Filter data-icon="inline-start" />
            <span>{{ t('table.filter') }}</span>
            <Badge v-if="activeCount > 0" variant="secondary">
              {{ activeCount }}
            </Badge>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" class="w-96 max-w-[calc(100vw-2rem)]">
          <ReuseFilterPanel />
        </PopoverContent>
      </Popover>

      <Dialog v-else-if="layout === 'modal'" v-model:open="open">
        <DialogTrigger as-child>
          <Button variant="outline" size="sm">
            <Filter data-icon="inline-start" />
            <span>{{ t('table.filter') }}</span>
            <Badge v-if="activeCount > 0" variant="secondary">
              {{ activeCount }}
            </Badge>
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
    </template>

    <!-- Inline above-content layouts -->
    <template v-else-if="placement === 'above-content'">
      <div v-if="layout === 'above-content'" class="rounded-lg border bg-card p-4">
        <ReuseFilterPanel inline />
      </div>

      <Collapsible
        v-else-if="layout === 'above-content-collapsible'"
        v-model:open="collapsibleOpen"
        class="rounded-lg border bg-card"
      >
        <div class="flex items-center justify-between px-4 py-2.5">
          <CollapsibleTrigger as-child>
            <Button type="button" variant="ghost" size="sm" class="-ml-2">
              <Filter data-icon="inline-start" />
              <span>{{ t('table.filter') }}</span>
              <Badge v-if="activeCount > 0" variant="secondary">
                {{ activeCount }}
              </Badge>
              <ChevronDown
                data-icon="inline-end"
                :class="cn('transition-transform', collapsibleOpen && 'rotate-180')"
              />
            </Button>
          </CollapsibleTrigger>
          <span class="text-xs text-muted-foreground">
            {{ collapsibleOpen ? t('table.collapseFilters') : t('table.expandFilters') }}
          </span>
        </div>

        <CollapsibleContent class="border-t px-4 py-4">
          <ReuseFilterPanel inline />
        </CollapsibleContent>
      </Collapsible>
    </template>
  </template>
</template>
