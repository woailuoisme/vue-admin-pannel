<script setup lang="ts">
import { cn } from 'cn'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { m } from '@/paraglide/messages'

const open = defineModel<boolean>('open', { default: false })

const {
  title,
  description = undefined,
  confirmLabel = undefined,
  cancelLabel = undefined,
  variant = 'default',
  pending = false,
} = defineProps<{
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'default' | 'destructive'
  pending?: boolean
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

function handleOpenUpdate(next: boolean) {
  if (!next && pending) return
  open.value = next
  if (!next) {
    emit('cancel')
  }
}
</script>

<template>
  <AlertDialog :open="open" @update:open="handleOpenUpdate">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ title }}</AlertDialogTitle>
        <AlertDialogDescription :class="cn(!description && 'sr-only')">
          {{ description || title }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel :disabled="pending">
          {{ cancelLabel ?? m.actions_cancel() }}
        </AlertDialogCancel>
        <!-- 保留 Button 手动驱动 confirm 回调，避免异步执行期间弹窗瞬间关闭吞掉 Spinner -->
        <Button
          data-slot="alert-dialog-action"
          type="button"
          :variant="variant"
          :disabled="pending"
          @click="emit('confirm')"
        >
          <Spinner v-if="pending" data-icon="inline-start" />
          {{ confirmLabel ?? m.actions_confirm() }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
