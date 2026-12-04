<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, Check } from '@lucide/vue'
import { Spinner } from '@/components/ui/spinner'
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from '@/components/ui/stepper'
import { cn } from 'cn'

export type StepTimelineStatus = 'completed' | 'active' | 'pending' | 'loading' | 'error'

export interface StepTimelineItem {
  key: string
  label: string
  description?: string
  disabled?: boolean
  status?: StepTimelineStatus
}

const {
  steps,
  linear = true,
  class: className = undefined,
} = defineProps<{
  steps: readonly StepTimelineItem[]
  linear?: boolean
  class?: string
}>()

const modelValue = defineModel<number>({ default: 1 })

interface ResolvedStepView extends StepTimelineItem {
  stepNumber: number
  resolvedStatus: StepTimelineStatus
  connectorCompleted: boolean
  isInteractive: boolean
  indicatorClasses: string
  titleClasses: string
}

function indicatorClass(status: StepTimelineStatus, interactive: boolean): string {
  return cn(
    'size-8 shrink-0 rounded-full text-xs font-semibold transition-all duration-200',
    status === 'pending' && 'border border-border bg-muted/40 text-muted-foreground group-data-[disabled]:opacity-75',
    (status === 'active' || status === 'loading') &&
      'border border-primary bg-primary text-primary-foreground ring-4 ring-primary/15 group-data-[disabled]:text-primary-foreground group-data-[disabled]:opacity-100',
    status === 'completed' &&
      'border border-primary/40 bg-primary/12 text-primary group-data-[disabled]:text-primary group-data-[disabled]:opacity-100',
    status === 'error' &&
      'border border-destructive bg-destructive text-destructive-foreground ring-4 ring-destructive/15 group-data-[disabled]:text-destructive-foreground group-data-[disabled]:opacity-100',
    interactive && 'group-hover/trigger:border-primary group-hover/trigger:bg-primary/20',
  )
}

function titleClass(status: StepTimelineStatus): string {
  return cn(
    'text-xs leading-snug font-medium whitespace-normal @md:text-center',
    status === 'pending' && 'text-muted-foreground',
    (status === 'active' || status === 'loading') && 'font-semibold text-foreground',
    status === 'completed' && 'text-foreground',
    status === 'error' && 'font-semibold text-destructive',
  )
}

const resolvedSteps = computed<ResolvedStepView[]>(() =>
  steps.map((step, idx) => {
    const stepNumber = idx + 1
    let resolvedStatus: StepTimelineStatus
    if (step.status) {
      resolvedStatus = step.status
    } else if (stepNumber < modelValue.value) {
      resolvedStatus = 'completed'
    } else if (stepNumber === modelValue.value) {
      resolvedStatus = 'active'
    } else {
      resolvedStatus = 'pending'
    }

    const isCurrent = stepNumber === modelValue.value
    const isInteractive = !step.disabled && !isCurrent

    return {
      key: step.key,
      label: step.label,
      description: step.description,
      disabled: step.disabled,
      status: step.status,
      stepNumber,
      resolvedStatus,
      connectorCompleted: resolvedStatus === 'completed' || stepNumber < modelValue.value,
      isInteractive,
      indicatorClasses: indicatorClass(resolvedStatus, isInteractive),
      titleClasses: titleClass(resolvedStatus),
    }
  }),
)
</script>

<template>
  <div :class="cn('@container w-full', className)">
    <Stepper
      :model-value="modelValue"
      :linear="linear"
      class="flex w-full flex-col gap-0 @md:flex-row @md:items-start @md:gap-0"
      @update:model-value="(next) => (modelValue = next ?? 1)"
    >
      <StepperItem
        v-for="(step, idx) in resolvedSteps"
        :key="step.key"
        :step="step.stepNumber"
        :disabled="step.disabled"
        class="relative flex w-full flex-row items-start justify-start gap-3 pb-5 last:pb-0 @md:flex-1 @md:flex-col @md:items-center @md:gap-0 @md:pb-0"
      >
        <StepperSeparator
          v-if="idx < resolvedSteps.length - 1"
          data-slot="step-connector"
          :class="
            cn(
              'pointer-events-none absolute top-9 bottom-1 left-[15px] w-0.5 transition-colors duration-200',
              '@md:top-[15px] @md:right-[calc(-50%+22px)] @md:bottom-auto @md:left-[calc(50%+22px)] @md:h-0.5 @md:w-auto',
              step.connectorCompleted
                ? 'bg-primary group-data-[disabled]:bg-primary group-data-[disabled]:opacity-100'
                : 'bg-border group-data-[disabled]:bg-border group-data-[disabled]:opacity-75',
              'group-data-[state=completed]:bg-primary',
            )
          "
        />

        <StepperTrigger
          :disabled="step.disabled || step.stepNumber === modelValue"
          :class="
            cn(
              'group/trigger flex flex-row items-start gap-3 rounded-md p-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              '@md:w-full @md:flex-col @md:items-center @md:gap-2 @md:text-center',
              step.isInteractive ? 'cursor-pointer' : 'cursor-default',
            )
          "
        >
          <StepperIndicator :class="step.indicatorClasses">
            <Spinner v-if="step.resolvedStatus === 'loading'" class="size-4" />
            <AlertCircle v-else-if="step.resolvedStatus === 'error'" class="size-4" />
            <Check v-else-if="step.resolvedStatus === 'completed'" class="size-4" />
            <span v-else>{{ step.stepNumber }}</span>
          </StepperIndicator>

          <div class="flex min-w-0 flex-col gap-0.5 pt-1 @md:items-center @md:px-1.5 @md:pt-0">
            <StepperTitle :class="step.titleClasses">
              {{ step.label }}
            </StepperTitle>
            <StepperDescription
              v-if="step.description"
              class="text-xs leading-snug text-muted-foreground @md:text-center"
            >
              {{ step.description }}
            </StepperDescription>
          </div>
        </StepperTrigger>
      </StepperItem>
    </Stepper>
  </div>
</template>
