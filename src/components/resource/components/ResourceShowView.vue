<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { type Action, ActionGroup, ActionModalHost, useActionRunner } from '@/components/action'
import { Infolist, type InfolistNodeInput } from '@/components/infolist'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { cn } from 'cn'
import type {
  ResourceAction,
  ResourceOptimisticPatchInput,
  ResourceRecord,
  ResourceShowConfig,
} from '../types'

const props = defineProps<{
  record: ResourceRecord
  // eslint-disable-next-line typescript/no-explicit-any
  config: ResourceShowConfig<any, any, any>
  deps?: unknown
  updating?: boolean
  onOptimisticPatch: (
    input: ResourceOptimisticPatchInput<ResourceRecord, object>,
  ) => Promise<unknown>
  can: (action: ResourceAction, record?: ResourceRecord) => boolean
}>()

const { t, locale } = useI18n()
const actionRunner = useActionRunner<ResourceRecord>()
const updatingRef = toRef(props, 'updating')

const statusBadge = computed(() => props.config.statusBadge?.(props.record) ?? null)

const subtitleText = computed(
  () => props.config.headerSubtitle?.(props.record, { t, locale }) ?? '',
)

const headerActions = computed<Action<ResourceRecord>[]>(() => {
  if (!props.config.headerActions) return []
  return props.config.headerActions(props.record, {
    t,
    locale,
    deps: props.deps,
    optimisticPatch: props.onOptimisticPatch,
    updating: updatingRef,
    can: props.can,
  })
})

const infolistSchema = computed<InfolistNodeInput<Record<string, unknown>>[]>(() =>
  props.config.infolist(props.record, { t, locale, deps: props.deps }),
)

const footerSummary = computed(
  () => props.config.footerSummary?.(props.record, { t, locale }) ?? null,
)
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

      <ActionGroup
        v-if="headerActions.length > 0"
        :actions="headerActions"
        :context="record"
        :runner="actionRunner"
      />
    </div>

    <Separator />

    <Infolist
      :record="record as unknown as Record<string, unknown>"
      :schema="infolistSchema"
      :columns="config.infolistColumns ?? 2"
    />

    <component :is="config.extraComponent" v-if="config.extraComponent" :record="record" />

    <div v-if="footerSummary" class="flex items-center justify-end gap-3 pt-1 text-sm">
      <span class="text-muted-foreground">{{ footerSummary.label }}</span>
      <span class="text-lg font-bold tabular-nums">{{ footerSummary.value }}</span>
    </div>

    <ActionModalHost :runner="actionRunner" />
  </div>
</template>
