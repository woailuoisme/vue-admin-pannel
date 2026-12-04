<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Badge } from '@/components/ui/badge'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'

const { items, limit = 3 } = defineProps<{
  items: readonly string[]
  limit?: number
}>()

const { t } = useI18n()
const visible = computed(() => items.slice(0, Math.max(1, limit)))
const overflow = computed(() => Math.max(items.length - visible.value.length, 0))
</script>

<template>
  <div class="flex flex-wrap items-center gap-1">
    <Badge v-for="(item, idx) in visible" :key="`${item}-${idx}`" variant="secondary">
      {{ item }}
    </Badge>

    <HoverCard v-if="overflow > 0" :open-delay="180" :close-delay="100">
      <HoverCardTrigger as-child>
        <button
          type="button"
          class="inline-flex rounded-4xl"
          :aria-label="t('display.moreTags', { count: overflow })"
          @click.stop
        >
          <Badge variant="outline">+{{ overflow }}</Badge>
        </button>
      </HoverCardTrigger>
      <HoverCardContent class="w-64">
        <div class="flex flex-wrap gap-1.5">
          <Badge v-for="(item, idx) in items" :key="`all-${item}-${idx}`" variant="secondary">
            {{ item }}
          </Badge>
        </div>
      </HoverCardContent>
    </HoverCard>
  </div>
</template>
