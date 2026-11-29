<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ArrowLeft, ArrowRight, Check } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { resolveGridColumnsClass, resolveLabel, resolveSpanClass } from '@/lib/layout-grid'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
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
import { collectFieldNames } from '../schema-utils'
import type { FormWizardConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'
import { useFormSchemaContext } from '../useFormSchema'

const { config } = defineProps<{
  config: FormWizardConfig
}>()

const { t } = useI18n()
const ctx = useFormSchemaContext()
const currentStep = shallowRef(1)

const resolvedSteps = computed(() =>
  config.steps.map((step) => ({
    raw: step,
    key: step.key,
    label: resolveLabel(step.label),
    description: resolveLabel(step.description),
    gridClass: resolveGridColumnsClass(step.columns ?? 1),
    children: step.children,
  })),
)

const activeIndex = computed(() =>
  Math.max(0, Math.min(currentStep.value - 1, resolvedSteps.value.length - 1)),
)
const activeStep = computed(() => resolvedSteps.value[activeIndex.value])
const isFirst = computed(() => currentStep.value <= 1)
const isLast = computed(() => currentStep.value >= resolvedSteps.value.length)
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
const submitButtonLabel = computed(() => resolveLabel(config.submitLabel) || t('actions.save'))

async function goNext() {
  const step = activeStep.value
  if (!step || isLast.value) return

  const targetFields = step.raw.validateFields ?? collectFieldNames(step.raw.children)
  if (targetFields.length > 0) {
    await ctx.form.validate('submit')
    const hasStepError = targetFields.some((name) => {
      const meta = ctx.form.getFieldMeta(name)
      const errors = ctx.getFieldErrors(name, meta?.errors ?? [], true)
      return errors.length > 0
    })
    if (hasStepError) {
      ctx.revealFields(targetFields)
      return
    }
  }
  currentStep.value += 1
}

function goPrev() {
  if (!isFirst.value) {
    currentStep.value -= 1
  }
}
</script>

<template>
  <div :class="cn('@container col-span-full flex flex-col gap-5', spanClass)">
    <Stepper v-model="currentStep" class="w-full">
      <StepperItem
        v-for="(step, idx) in resolvedSteps"
        :key="step.key"
        :step="idx + 1"
        class="relative flex w-full flex-col items-center justify-center"
      >
        <StepperSeparator
          v-if="idx < resolvedSteps.length - 1"
          class="absolute top-5 left-[calc(50%+20px)] right-[calc(-50%+10px)]"
        />
        <StepperTrigger class="flex flex-col items-center gap-1.5 text-center">
          <StepperIndicator>
            <Check v-if="currentStep > idx + 1" class="size-4" />
            <span v-else>{{ idx + 1 }}</span>
          </StepperIndicator>
          <div class="flex flex-col gap-0.5">
            <StepperTitle class="text-xs font-medium">{{ step.label }}</StepperTitle>
            <StepperDescription v-if="step.description" class="text-xs text-muted-foreground">
              {{ step.description }}
            </StepperDescription>
          </div>
        </StepperTrigger>
      </StepperItem>
    </Stepper>

    <div v-if="activeStep" :class="cn('grid gap-4', activeStep.gridClass)">
      <SchemaNodeRenderer
        v-for="(child, idx) in activeStep.children"
        :key="`${activeStep.key}-${child.key ?? idx}`"
        :node="child"
      />
    </div>

    <Separator />

    <div class="flex items-center justify-between gap-2">
      <Button
        type="button"
        variant="outline"
        :disabled="isFirst || ctx.isSubmitting.value"
        @click="goPrev"
      >
        <ArrowLeft data-icon="inline-start" />
        {{ t('form.prevStep') }}
      </Button>

      <Button v-if="!isLast" type="button" @click="goNext">
        {{ t('form.nextStep') }}
        <ArrowRight data-icon="inline-end" />
      </Button>

      <Button v-else type="submit" :disabled="ctx.isSubmitting.value">
        <Spinner v-if="ctx.isSubmitting.value" data-icon="inline-start" />
        {{ submitButtonLabel }}
      </Button>
    </div>
  </div>
</template>
