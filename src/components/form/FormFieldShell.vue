<script setup lang="ts">
import { computed } from 'vue'
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel, FieldTitle } from '@/components/ui/field'
import { cn } from 'cn'

const {
  id = undefined,
  name,
  label = undefined,
  description = undefined,
  hint = undefined,
  required = false,
  disabled = false,
  inlineLabel = false,
  omitLabelFor = false,
  errors = [],
  orientation = 'vertical',
} = defineProps<{
  id?: string
  name: string
  label?: string
  description?: string
  hint?: string
  required?: boolean
  disabled?: boolean
  inlineLabel?: boolean
  omitLabelFor?: boolean
  errors?: readonly { message: string }[]
  orientation?: 'vertical' | 'horizontal' | 'responsive'
}>()

const errorList = computed(() => [...(errors ?? [])])
const isInvalid = computed(() => errorList.value.length > 0)
const resolvedId = computed(() => id || name)
const titleId = computed(() => (omitLabelFor && label ? `${resolvedId.value}-label` : undefined))
</script>

<template>
  <Field
    :orientation="orientation"
    :data-invalid="isInvalid ? true : undefined"
    :data-disabled="disabled ? true : undefined"
    :class="
      cn('@container', inlineLabel && '@[420px]:grid @[420px]:grid-cols-12 @[420px]:items-start @[420px]:gap-x-4')
    "
  >
    <div
      v-if="label || hint"
      :class="
        cn(
          'flex items-center justify-between gap-2',
          inlineLabel && '@[420px]:col-span-4 @[420px]:flex-col @[420px]:items-start @[420px]:gap-0.5 @[420px]:pt-2',
        )
      "
    >
      <FieldTitle v-if="label && omitLabelFor" :id="titleId">
        <span>{{ label }}</span>
        <span v-if="required" class="text-destructive" aria-hidden="true">*</span>
      </FieldTitle>
      <FieldLabel v-else-if="label" :for="resolvedId">
        <span>{{ label }}</span>
        <span v-if="required" class="text-destructive" aria-hidden="true">*</span>
      </FieldLabel>
      <span v-if="hint" class="text-xs text-muted-foreground">{{ hint }}</span>
    </div>

    <FieldContent :class="cn(inlineLabel && '@[420px]:col-span-8')">
      <slot :id="resolvedId" :invalid="isInvalid" :label-id="titleId" />
      <FieldDescription v-if="description">{{ description }}</FieldDescription>
      <FieldError v-if="errorList.length > 0" :errors="errorList" />
    </FieldContent>
  </Field>
</template>
