<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { type Action, ActionGroup, ActionModalHost, useScopedActionRunner } from '@/components/action'
import { Infolist, type InfolistNodeInput } from '@/components/infolist'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { cn } from 'cn'
import { tryUseResourceShowScope } from '../composables/useResourceContext'
import type { ResourceAction, ResourceOptimisticPatchInput, ResourceRecord, ResourceShowConfig } from '../types'

const {
  record,
  config,
  deps,
  updating = false,
  onOptimisticPatch,
  can,
} = defineProps<{
  record: ResourceRecord
  // eslint-disable-next-line typescript/no-explicit-any
  config: ResourceShowConfig<any, any, any>
  deps?: unknown
  updating?: boolean
  onOptimisticPatch?: (input: ResourceOptimisticPatchInput<ResourceRecord, object>) => Promise<unknown>
  can?: (action: ResourceAction, record?: ResourceRecord) => boolean
}>()

const { t, locale } = useI18n()
const { runner: actionRunner, ownsHost: ownsActionHost } = useScopedActionRunner<ResourceRecord>()
const showScope = tryUseResourceShowScope()
const resolvedDeps = computed(() => deps ?? showScope?.deps)
const updatingRef = computed(() => Boolean(updating || showScope?.updating.value))
const resolvedPatch = computed(
  () =>
    onOptimisticPatch ??
    showScope?.onOptimisticPatch ??
    (() => Promise.reject(new Error('onOptimisticPatch is not provided in ResourceShowView'))),
)
const resolvedCan = computed(() => can ?? showScope?.can ?? (() => true))

const statusBadge = computed(() => config.statusBadge?.(record) ?? null)

const subtitleText = computed(() => config.headerSubtitle?.(record, { t, locale }) ?? '')

const headerActions = computed<Action<ResourceRecord>[]>(() => {
  if (!config.headerActions) return []
  return config.headerActions(record, {
    t,
    locale,
    deps: resolvedDeps.value,
    optimisticPatch: resolvedPatch.value,
    updating: updatingRef,
    can: resolvedCan.value,
  })
})

const infolistSchema = computed<InfolistNodeInput<Record<string, unknown>>[]>(() =>
  config.infolist(record, { t, locale, deps: resolvedDeps.value }),
)

const footerSummary = computed(() => config.footerSummary?.(record, { t, locale }) ?? null)
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-col gap-1">
        <div class="flex items-center gap-2">
          <span :class="cn('text-base font-semibold', config.headerTitleMono && 'font-mono')">
            {{ config.headerTitle(record) }}
          </span>
          <Badge v-if="statusBadge" :variant="statusBadge.variant">
            {{ statusBadge.label }}
          </Badge>
        </div>
        <span v-if="subtitleText" class="text-xs text-muted-foreground">
          {{ subtitleText }}
        </span>
      </div>

      <ActionGroup v-if="headerActions.length > 0" :actions="headerActions" :context="record" :runner="actionRunner" />
    </div>

    <Separator />

    <Infolist :record="record" :schema="infolistSchema" :columns="config.infolistColumns ?? 2" />

    <component :is="config.extraComponent" v-if="config.extraComponent" :record="record" />

    <div v-if="footerSummary" class="flex items-center justify-end gap-3 pt-1 text-sm">
      <span class="text-muted-foreground">{{ footerSummary.label }}</span>
      <span class="text-lg font-bold tabular-nums">{{ footerSummary.value }}</span>
    </div>

    <ActionModalHost v-if="ownsActionHost" :runner="actionRunner" />
  </div>
</template>
