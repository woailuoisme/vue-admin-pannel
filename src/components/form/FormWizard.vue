<script setup lang="ts">
import { computed, onScopeDispose, shallowRef } from 'vue'
import { Check } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import type { FormWizardStep } from './types'
import { useAppFormContext } from './useAppForm'
import { m } from '@/paraglide/messages'

const {
  steps,
  submitLabel = undefined,
  initialStep = 0,
} = defineProps<{
  steps: readonly FormWizardStep[]
  submitLabel?: string
  initialStep?: number
}>()

const emit = defineEmits<{
  'step-change': [stepKey: string, index: number]
}>()

const ctx = useAppFormContext()
const unregisterWizard = ctx.markWizardActive()
onScopeDispose(unregisterWizard)

const activeIndex = shallowRef(initialStep)
const activeStep = computed(() => steps[activeIndex.value] ?? steps[0])
const isFirstStep = computed(() => activeIndex.value === 0)
const isLastStep = computed(() => activeIndex.value >= steps.length - 1)
const isViewOnly = computed(() => ctx.operation.value === 'view')

async function validateCurrentStep(): Promise<boolean> {
  const fields = activeStep.value?.validateFields ?? []
  if (fields.length === 0) return true
  return ctx.validateFields(fields)
}

async function goToStep(targetIndex: number) {
  if (targetIndex < 0 || targetIndex >= steps.length) return
  if (steps[targetIndex]?.disabled) return
  if (targetIndex > activeIndex.value) {
    const ok = await validateCurrentStep()
    if (!ok) return
  }
  activeIndex.value = targetIndex
  const step = steps[targetIndex]
  if (step) emit('step-change', step.key, targetIndex)
}

async function nextStep() {
  await goToStep(activeIndex.value + 1)
}

function prevStep() {
  void goToStep(activeIndex.value - 1)
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <nav aria-label="Wizard steps" class="flex flex-wrap items-center gap-2">
      <button
        v-for="(step, idx) in steps"
        :key="step.key"
        type="button"
        data-slot="wizard-step-button"
        :disabled="step.disabled"
        :class="
          cn(
            'flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors',
            idx === activeIndex
              ? 'border-primary bg-primary/5 text-primary'
              : idx < activeIndex
                ? 'border-border bg-card text-foreground'
                : 'border-border/70 bg-muted/40 text-muted-foreground',
            step.disabled && 'cursor-not-allowed opacity-50',
          )
        "
        @click="goToStep(idx)"
      >
        <span
          :class="
            cn(
              'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
              idx < activeIndex
                ? 'bg-primary text-primary-foreground'
                : idx === activeIndex
                  ? 'border border-primary text-primary'
                  : 'border border-muted-foreground/40 text-muted-foreground',
            )
          "
        >
          <Check v-if="idx < activeIndex" class="size-3" />
          <span v-else>{{ idx + 1 }}</span>
        </span>
        <span class="font-medium">{{ step.label }}</span>
      </button>
    </nav>

    <Card v-if="activeStep">
      <CardHeader class="border-b">
        <div class="flex items-center justify-between gap-2">
          <CardTitle class="text-base">{{ activeStep.label }}</CardTitle>
          <span class="text-xs text-muted-foreground tabular-nums">
            Step {{ activeIndex + 1 }} of {{ steps.length }}
          </span>
        </div>
        <CardDescription v-if="activeStep.description">{{ activeStep.description }}</CardDescription>
      </CardHeader>
      <CardContent class="pt-5">
        <slot
          v-if="$slots[`step-${activeStep.key}`]"
          :name="`step-${activeStep.key}`"
          :step="activeStep"
          :index="activeIndex"
        />
        <slot v-else :step="activeStep" :index="activeIndex" />
      </CardContent>
    </Card>

    <div class="flex items-center justify-between gap-2">
      <Button type="button" variant="outline" :disabled="isFirstStep || ctx.isSubmitting.value" @click="prevStep">
        {{ m.form_prev_step() }}
      </Button>

      <div class="flex items-center gap-2">
        <Button v-if="!isLastStep" type="button" :disabled="ctx.isSubmitting.value" @click="nextStep">
          {{ m.form_next_step() }}
        </Button>
        <Button
          v-else-if="!isViewOnly"
          type="button"
          :disabled="ctx.isSubmitting.value || ctx.hasActiveUploads.value"
          @click="ctx.handleSubmit()"
        >
          <Spinner v-if="ctx.isSubmitting.value" data-icon="inline-start" />
          {{ submitLabel || m.actions_save() }}
        </Button>
      </div>
    </div>
  </div>
</template>
