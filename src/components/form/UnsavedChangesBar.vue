<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import StatusDot from '@/components/display/StatusDot.vue'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'

const {
  dirty,
  submitting = false,
  disabled = false,
  message = undefined,
  discardLabel = undefined,
  saveLabel = undefined,
  class: className = undefined,
} = defineProps<{
  dirty: boolean
  submitting?: boolean
  disabled?: boolean
  message?: string
  discardLabel?: string
  saveLabel?: string
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  discard: []
  save: []
}>()

const { t } = useI18n()
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-3 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-3 opacity-0"
    >
      <div
        v-if="dirty"
        data-slot="unsaved-changes-bar"
        :class="
          cn('pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4 print:hidden', className)
        "
      >
        <div
          role="status"
          aria-live="polite"
          class="pointer-events-auto mr-12 flex max-w-full flex-wrap items-center justify-between gap-3 rounded-xl border bg-popover/95 px-4 py-2.5 text-popover-foreground shadow-lg backdrop-blur-md sm:mr-14 md:mr-0"
        >
          <div class="flex items-center gap-2 text-sm font-medium">
            <StatusDot tone="warning" pulse />
            <span>{{ message ?? t('form.unsavedBarMessage') }}</span>
          </div>

          <div class="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" :disabled="submitting" @click="emit('discard')">
              {{ discardLabel ?? t('form.discardDraft') }}
            </Button>
            <Button type="button" size="sm" :disabled="submitting || disabled" @click="emit('save')">
              <Spinner v-if="submitting" data-icon="inline-start" />
              {{ saveLabel ?? t('actions.save') }}
            </Button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
