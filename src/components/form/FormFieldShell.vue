<script setup lang="ts">
import { computed } from 'vue'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { cn } from 'cn'

const props = withDefaults(
  defineProps<{
    id?: string
    name: string
    label?: string
    description?: string
    hint?: string
    required?: boolean
    disabled?: boolean
    inlineLabel?: boolean
    errors?: readonly { message: string }[]
    touched?: boolean
    orientation?: 'vertical' | 'horizontal' | 'responsive'
  }>(),
  {
    id: undefined,
    label: undefined,
    description: undefined,
    hint: undefined,
    required: false,
    disabled: false,
    inlineLabel: false,
    errors: () => [],
    touched: false,
    orientation: 'vertical',
  },
)

const errorList = computed(() => [...(props.errors ?? [])])
const isInvalid = computed(() => errorList.value.length > 0)
</script>

<template>
  <Field
    :orientation="orientation"
    :data-invalid="isInvalid ? true : undefined"
    :data-disabled="disabled ? true : undefined"
    :class="
      cn(
        '@container',
        inlineLabel && '@[420px]:grid @[420px]:grid-cols-12 @[420px]:items-start @[420px]:gap-x-4',
      )
    "
  >
    <div
      v-if="label || hint"
      :class="
        cn(
          'flex items-center justify-between gap-2',
          inlineLabel &&
            '@[420px]:col-span-4 @[420px]:flex-col @[420px]:items-start @[420px]:gap-0.5 @[420px]:pt-2',
        )
      "
    >
      <FieldLabel v-if="label" :for="id">
        <span>{{ label }}</span>
        <span v-if="required" class="ml-0.5 text-destructive" aria-hidden="true">*</span>
      </FieldLabel>
      <span v-if="hint" class="text-xs text-muted-foreground">{{ hint }}</span>
    </div>

    <div :class="cn('flex min-w-0 flex-col gap-1.5', inlineLabel && '@[420px]:col-span-8')">
      <slot :id="id || name" :invalid="isInvalid" />
      <FieldDescription v-if="description">{{ description }}</FieldDescription>
      <FieldError v-if="errorList.length > 0" :errors="errorList" />
    </div>
  </Field>
</template>
