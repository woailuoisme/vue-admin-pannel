<script setup lang="ts">
import { AlertTriangle, ShieldCheck } from '@lucide/vue'
import { SectionCard } from '@/components/display'
import { FormField, NumberControl, TextControl, TextareaAutosize, useAppFormContext } from '@/components/form'
import { notify } from '@/components/notification'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { InputGroupButton } from '@/components/ui/input-group'
import { Switch } from '@/components/ui/switch'
import type { FormShowcaseValues } from './schemas'

const ctx = useAppFormContext<FormShowcaseValues>()

function recalcEstimatedTotal(cost: unknown, count: unknown) {
  ctx.setFieldValue('estimatedTotal', Number(cost ?? 0) * Number(count ?? 0))
}

function fillSampleCoupon() {
  ctx.setFieldValue('discountCode', 'SAVE20')
  notify.info('已填入示例优惠码 SAVE20')
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <Alert>
      <ShieldCheck />
      <AlertTitle>响应式字段联动 (Vue 3.5 原生条件与联动派生)</AlertTitle>
      <AlertDescription>
        切换开关或修改单价/数量时，关联字段通过原生模板 `v-if`、`:disabled` 与 `@change` 自动计算与显隐。
      </AlertDescription>
    </Alert>

    <SectionCard title="联动计算与动态显隐" :columns="2">
      <FormField
        name="unitCost"
        label="单价 (元)"
        @change="(next) => recalcEstimatedTotal(next, ctx.values.value.unitCount)"
      >
        <template #default="{ controlBind }">
          <NumberControl v-bind="controlBind" :min="1" />
        </template>
      </FormField>

      <FormField
        name="unitCount"
        label="采购数量"
        @change="(next) => recalcEstimatedTotal(ctx.values.value.unitCost, next)"
      >
        <template #default="{ controlBind }">
          <NumberControl v-bind="controlBind" :min="1" />
        </template>
      </FormField>

      <FormField name="estimatedTotal" label="实时估算总额（自动派生）" disabled>
        <template #default="{ controlBind }">
          <NumberControl v-bind="controlBind" />
        </template>
      </FormField>

      <FormField name="enableDiscount" label="启用优惠券码字段">
        <template #default="{ id, value, setValue, disabled }">
          <div class="flex items-center gap-2.5 py-1">
            <Switch
              :id="id"
              :model-value="Boolean(value)"
              :disabled="disabled"
              @update:model-value="(next) => setValue(Boolean(next))"
            />
            <span class="text-sm leading-none">开启后展示下方折扣码输入框</span>
          </div>
        </template>
      </FormField>

      <FormField v-if="ctx.values.value.enableDiscount" name="discountCode" label="专属优惠码 (条件可见)">
        <template #default="{ controlBind, disabled }">
          <TextControl v-bind="controlBind" uppercase>
            <template #suffix-action>
              <InputGroupButton size="xs" :disabled="disabled" @click="fillSampleCoupon"> 填入示例 </InputGroupButton>
            </template>
          </TextControl>
        </template>
      </FormField>

      <FormField name="lockEdits" label="锁定下方备注框">
        <template #default="{ id, value, setValue, disabled }">
          <div class="flex items-center gap-2.5 py-1">
            <Switch
              :id="id"
              :model-value="Boolean(value)"
              :disabled="disabled"
              @update:model-value="(next) => setValue(Boolean(next))"
            />
            <span class="text-sm leading-none">开启后动态禁用关联输入框</span>
          </div>
        </template>
      </FormField>

      <FormField name="protectedNote" label="受控备注字段" :disabled="Boolean(ctx.values.value.lockEdits)" span="full">
        <template #default="{ controlBind }">
          <TextareaAutosize v-bind="controlBind" :rows="2" />
        </template>
      </FormField>
    </SectionCard>

    <Alert v-if="ctx.values.value.lockEdits" variant="destructive">
      <AlertTriangle />
      <AlertTitle>当前表单已被锁定保护</AlertTitle>
      <AlertDescription>当上方“锁定下方备注框”开启时，此警告条动态显露。</AlertDescription>
    </Alert>
  </div>
</template>
