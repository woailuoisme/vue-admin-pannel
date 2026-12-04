<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { ArrowLeft, ArrowRight } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { resolveGridColumnsClass, resolveSpanClass } from '@/lib/layout-grid'
import { resolveLabel } from '@/lib/reactive'
import { StepTimeline, type StepTimelineItem, type StepTimelineStatus } from '@/components/stepper'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { cn } from 'cn'
import { collectFieldNames, matchesFieldPath } from '../schema-utils'
import type { FormWizardConfig } from '../types'
import SchemaNodeRenderer from '../SchemaNodeRenderer.vue'
import { useFormSchemaContext } from '../useFormSchema'

const { config } = defineProps<{
  config: FormWizardConfig
}>()

const { t } = useI18n()
const ctx = useFormSchemaContext()
const currentStep = shallowRef(1)
const maxUnlockedStep = shallowRef(1)
/** 1 = 前进，-1 = 后退，用于决定步骤切换的位移方向（含点击 Stepper 跳转） */
const direction = shallowRef<1 | -1>(1)
/** 步骤切换过渡期间的导航锁，避免旧步骤尚未卸载时再次提交校验而跳过新步骤 */
const isTransitioning = shallowRef(false)
/** 记录触发过校验尝试的步骤编号，避免未触达步骤提前暴露错误状态 */
const attemptedSteps = shallowRef<ReadonlySet<number>>(new Set())
const fieldMetaStore = ctx.form.useStore(
  (state) => state.fieldMeta as Record<string, { errors?: readonly unknown[] } | undefined>,
)
let transitionTimer: ReturnType<typeof setTimeout> | undefined

const resolvedSteps = computed(() =>
  config.steps.map((step) => ({
    raw: step,
    key: step.key,
    label: resolveLabel(step.label),
    description: resolveLabel(step.description),
    gridClass: resolveGridColumnsClass(step.columns ?? 1),
    children: step.children,
    targetFields: step.validateFields ?? collectFieldNames(step.children),
  })),
)

const activeIndex = computed(() => Math.max(0, Math.min(currentStep.value - 1, resolvedSteps.value.length - 1)))
const activeStep = computed(() => resolvedSteps.value[activeIndex.value])
const isFirst = computed(() => currentStep.value <= 1)
const isLast = computed(() => currentStep.value >= resolvedSteps.value.length)
const spanClass = computed(() => resolveSpanClass(config.columnSpan))
const submitButtonLabel = computed(() => resolveLabel(config.submitLabel) || t('actions.save'))

const stepActiveClass = 'transition duration-200 ease-out motion-reduce:transition-none'
const stepEnterFromClass = computed(() =>
  direction.value === 1 ? 'opacity-0 translate-x-6' : 'opacity-0 -translate-x-6',
)
const stepLeaveToClass = computed(() =>
  direction.value === 1 ? 'opacity-0 -translate-x-6' : 'opacity-0 translate-x-6',
)

/** 与 200ms 过渡对齐；即使 after-enter 因环境（如 jsdom）未触发也能自动解锁 */
const TRANSITION_GUARD_MS = 300

watch(currentStep, (next, prev) => {
  direction.value = next >= prev ? 1 : -1
  if (next > maxUnlockedStep.value) {
    maxUnlockedStep.value = next
  }
})

function findStepErrorPaths(
  targetFields: readonly string[],
  fieldMetaMap: Record<string, { errors?: readonly unknown[] } | undefined> = ctx.form.state.fieldMeta as Record<
    string,
    { errors?: readonly unknown[] } | undefined
  >,
): string[] {
  if (targetFields.length === 0) return []
  const candidatePaths = new Set<string>([
    ...targetFields,
    ...Object.keys(fieldMetaMap),
    ...Object.keys(ctx.serverErrors.value),
    ...Object.keys(ctx.structureErrors.value),
  ])

  const erroredPaths: string[] = []
  for (const candidate of candidatePaths) {
    if (!targetFields.some((target) => matchesFieldPath(target, candidate))) continue
    const meta = fieldMetaMap[candidate]
    if (ctx.getFieldErrors(candidate, meta?.errors ?? [], true).length > 0) {
      erroredPaths.push(candidate)
    }
  }
  return erroredPaths
}

const timelineSteps = computed<StepTimelineItem[]>(() => {
  const hasGlobalErrors =
    ctx.submissionAttempts.value > 0 ||
    Object.keys(ctx.serverErrors.value).length > 0 ||
    Object.keys(ctx.structureErrors.value).length > 0
  const metaMap = fieldMetaStore.value

  return resolvedSteps.value.map((step, idx) => {
    const stepNum = idx + 1
    const shouldCheckError = hasGlobalErrors || attemptedSteps.value.has(stepNum)
    const hasError = shouldCheckError && findStepErrorPaths(step.targetFields, metaMap).length > 0

    let status: StepTimelineStatus
    if (hasError) {
      status = 'error'
    } else if (stepNum < currentStep.value) {
      status = 'completed'
    } else if (stepNum === currentStep.value) {
      status = 'active'
    } else {
      status = 'pending'
    }

    return {
      key: step.key,
      label: step.label,
      description: step.description,
      status,
      disabled: stepNum > maxUnlockedStep.value,
    }
  })
})

watch([() => ctx.submissionAttempts.value, () => ctx.serverErrors.value], () => {
  if (ctx.submissionAttempts.value === 0 && Object.keys(ctx.serverErrors.value).length === 0) return
  for (let idx = 0; idx < resolvedSteps.value.length; idx += 1) {
    const step = resolvedSteps.value[idx]!
    const erroredPaths = findStepErrorPaths(step.targetFields)
    if (erroredPaths.length > 0) {
      if (idx + 1 !== currentStep.value) {
        ctx.revealFields([...step.targetFields, ...erroredPaths])
        currentStep.value = idx + 1
      }
      break
    }
  }
})

onScopeDispose(() => clearTimeout(transitionTimer))

function finishTransition() {
  clearTimeout(transitionTimer)
  transitionTimer = undefined
  isTransitioning.value = false
}

function beginTransition() {
  isTransitioning.value = true
  clearTimeout(transitionTimer)
  transitionTimer = setTimeout(finishTransition, TRANSITION_GUARD_MS)
}

async function validateStepFields(stepIndex: number): Promise<boolean> {
  const step = resolvedSteps.value[stepIndex]
  if (!step) return true
  const { targetFields } = step
  if (targetFields.length === 0) return true
  await ctx.form.validate('submit')
  const erroredPaths = findStepErrorPaths(targetFields)
  if (erroredPaths.length > 0) {
    if (!attemptedSteps.value.has(stepIndex + 1)) {
      attemptedSteps.value = new Set(attemptedSteps.value).add(stepIndex + 1)
    }
    ctx.revealFields([...targetFields, ...erroredPaths])
    return false
  }
  return true
}

async function goNext() {
  if (isLast.value || isTransitioning.value) return
  if (!(await validateStepFields(activeIndex.value))) return
  beginTransition()
  currentStep.value += 1
}

function goPrev() {
  if (isFirst.value || isTransitioning.value) return
  beginTransition()
  currentStep.value -= 1
}

async function handleStepUpdate(next: number | undefined) {
  if (next === undefined || next === currentStep.value || isTransitioning.value) return
  if (next < 1 || next > resolvedSteps.value.length) return
  if (next > currentStep.value) {
    if (next > maxUnlockedStep.value) return
    if (!(await validateStepFields(activeIndex.value))) return
  }
  beginTransition()
  currentStep.value = next
}
</script>

<template>
  <div :class="cn('@container col-span-full flex flex-col gap-5', spanClass)">
    <StepTimeline
      :model-value="currentStep"
      :steps="timelineSteps"
      :linear="false"
      @update:model-value="handleStepUpdate"
    />

    <Transition
      mode="out-in"
      :enter-active-class="stepActiveClass"
      :enter-from-class="stepEnterFromClass"
      enter-to-class="translate-x-0 opacity-100"
      leave-from-class="translate-x-0 opacity-100"
      :leave-to-class="stepLeaveToClass"
      :leave-active-class="stepActiveClass"
      @after-enter="finishTransition"
    >
      <div v-if="activeStep" :key="activeStep.key" :class="cn('grid gap-4', activeStep.gridClass)">
        <SchemaNodeRenderer
          v-for="(child, idx) in activeStep.children"
          :key="`${activeStep.key}-${child.key ?? idx}`"
          :node="child"
        />
      </div>
    </Transition>

    <Separator />

    <div class="flex items-center justify-between gap-2">
      <Button
        type="button"
        variant="outline"
        :disabled="isFirst || ctx.isSubmitting.value || isTransitioning"
        @click="goPrev"
      >
        <ArrowLeft data-icon="inline-start" />
        {{ t('form.prevStep') }}
      </Button>

      <Button v-if="!isLast" type="button" :disabled="isTransitioning" @click="goNext">
        {{ t('form.nextStep') }}
        <ArrowRight data-icon="inline-end" />
      </Button>

      <Button v-else type="submit" :disabled="ctx.isSubmitting.value || isTransitioning">
        <Spinner v-if="ctx.isSubmitting.value" data-icon="inline-start" />
        {{ submitButtonLabel }}
      </Button>
    </div>
  </div>
</template>
