<script setup lang="ts">
import { shallowRef } from 'vue'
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
import TableFilterPanel from './TableFilterPanel.vue'
import { useFilterDraft } from './useFilterDraft'

const props = withDefaults(
  defineProps<{
    placement?: 'toolbar' | 'above-content'
  }>(),
  {
    placement: 'toolbar',
  },
)

const { t } = useI18n()
const collapsibleOpen = shallowRef(false)

const {
  ctx,
  open,
  layout,
  allFilters,
  deferFilters,
  workingFilters,
  activeCount,
  setWorkingFilter,
  replaceWorkingFilters,
  applyDrafts,
  resetDrafts,
} = useFilterDraft()
</script>

<template>
  <template v-if="allFilters.length > 0">
    <!-- Toolbar-based layouts: dropdown & modal -->
    <template v-if="props.placement === 'toolbar'">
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
          <TableFilterPanel
            :filters="allFilters"
            :working-filters="workingFilters"
            :defer-filters="deferFilters"
            @update:defer-filters="(val) => ctx.list.setDeferFilters(val)"
            @update:filter="setWorkingFilter"
            @replace:filters="replaceWorkingFilters"
            @reset="resetDrafts"
            @apply="applyDrafts"
          />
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
          <TableFilterPanel
            :filters="allFilters"
            :working-filters="workingFilters"
            :defer-filters="deferFilters"
            inline
            @update:defer-filters="(val) => ctx.list.setDeferFilters(val)"
            @update:filter="setWorkingFilter"
            @replace:filters="replaceWorkingFilters"
            @reset="resetDrafts"
            @apply="applyDrafts"
          />
        </DialogContent>
      </Dialog>
    </template>

    <!-- Inline above-content layouts -->
    <template v-else-if="props.placement === 'above-content'">
      <div v-if="layout === 'above-content'" class="rounded-lg border bg-card p-4">
        <TableFilterPanel
          :filters="allFilters"
          :working-filters="workingFilters"
          :defer-filters="deferFilters"
          inline
          @update:defer-filters="(val) => ctx.list.setDeferFilters(val)"
          @update:filter="setWorkingFilter"
          @replace:filters="replaceWorkingFilters"
          @reset="resetDrafts"
          @apply="applyDrafts"
        />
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
                class="transition-transform"
                :class="{ 'rotate-180': collapsibleOpen }"
              />
            </Button>
          </CollapsibleTrigger>
          <span class="text-xs text-muted-foreground">
            {{ collapsibleOpen ? t('table.collapseFilters') : t('table.expandFilters') }}
          </span>
        </div>

        <CollapsibleContent class="border-t px-4 py-4">
          <TableFilterPanel
            :filters="allFilters"
            :working-filters="workingFilters"
            :defer-filters="deferFilters"
            inline
            @update:defer-filters="(val) => ctx.list.setDeferFilters(val)"
            @update:filter="setWorkingFilter"
            @replace:filters="replaceWorkingFilters"
            @reset="resetDrafts"
            @apply="applyDrafts"
          />
        </CollapsibleContent>
      </Collapsible>
    </template>
  </template>
</template>
