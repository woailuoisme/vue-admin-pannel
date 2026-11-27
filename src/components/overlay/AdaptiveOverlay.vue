<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { createReusableTemplate, useMediaQuery } from '@vueuse/core'
import { Maximize2, Minimize2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogScrollContent,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from 'cn'
import type { OverlayOptions } from './types'
import { buildDialogContentClass, buildSheetContentClass, resolveOverlayOptions } from './variants'

const open = defineModel<boolean>('open', { default: false })

const {
  title,
  description = undefined,
  badge = undefined,
  options = undefined,
  dirty = false,
  busy = false,
} = defineProps<{
  title: string
  description?: string
  badge?: string
  options?: OverlayOptions | null
  /** 存在未保存修改时，关闭动作将弹出二次确认框 */
  dirty?: boolean
  /** 拦截异步提交中的关闭动作 */
  busy?: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const { t } = useI18n()
const isMobileViewport = useMediaQuery('(max-width: 639px)', { ssrWidth: 1024 })

const userFullscreen = shallowRef<boolean | null>(null)
const discardConfirmOpen = shallowRef(false)

watch(open, (isOpen) => {
  if (!isOpen) {
    userFullscreen.value = null
    discardConfirmOpen.value = false
  }
})

const resolved = computed(() => resolveOverlayOptions(options))

const canToggleFullscreen = computed(
  () => resolved.value.fullscreen === 'toggle' || resolved.value.fullscreen === true,
)

const isMobileForcedFullscreen = computed(
  () => isMobileViewport.value && resolved.value.responsive === 'fullscreen',
)

const isFullscreen = computed(() =>
  Boolean(
    isMobileForcedFullscreen.value || (userFullscreen.value ?? resolved.value.fullscreen === true),
  ),
)

const useMobileDrawer = computed(
  () => isMobileViewport.value && resolved.value.responsive === 'drawer' && !isFullscreen.value,
)

const isSheet = computed(() => !useMobileDrawer.value && resolved.value.presentation === 'sheet')

const isPageScrollDialog = computed(
  () =>
    !useMobileDrawer.value &&
    !isSheet.value &&
    resolved.value.scrollMode === 'page' &&
    !isFullscreen.value,
)

const bodyScrollClass = computed(() => {
  if (useMobileDrawer.value || resolved.value.scrollMode === 'body' || isFullscreen.value) {
    return 'min-h-0 flex-1 overflow-y-auto px-6 py-4'
  }
  return 'px-6 py-4'
})

const dialogClass = computed(() => buildDialogContentClass(resolved.value, isFullscreen.value))
const sheetClass = computed(() => buildSheetContentClass(resolved.value, isFullscreen.value))

const [DefineHeaderBar, ReuseHeaderBar] = createReusableTemplate<{
  kind: 'dialog' | 'sheet' | 'drawer'
}>()
const [DefineBody, ReuseBody] = createReusableTemplate()
const [DefineFooterBar, ReuseFooterBar] = createReusableTemplate<{
  kind: 'dialog' | 'sheet' | 'drawer'
}>()

function toggleFullscreen() {
  if (!canToggleFullscreen.value) return
  userFullscreen.value = !isFullscreen.value
}

function requestClose() {
  if (busy) return
  if (dirty) {
    discardConfirmOpen.value = true
    return
  }
  open.value = false
  emit('close')
}

function handleOpenUpdate(next: boolean) {
  if (next) {
    open.value = true
    return
  }
  requestClose()
}

function confirmDiscard() {
  discardConfirmOpen.value = false
  open.value = false
  emit('close')
}

function handleEscapeKeyDown(event: Event) {
  if (discardConfirmOpen.value) {
    event.preventDefault()
    return
  }
  if (canToggleFullscreen.value && isFullscreen.value && !isMobileForcedFullscreen.value) {
    event.preventDefault()
    userFullscreen.value = false
    return
  }
  if (busy || dirty) {
    event.preventDefault()
    requestClose()
  }
}

function handlePointerDownOutside(event: Event) {
  if (discardConfirmOpen.value || !resolved.value.closeOnClickOutside) {
    event.preventDefault()
    return
  }
  if (busy || dirty) {
    event.preventDefault()
    requestClose()
  }
}

defineExpose({
  isFullscreen,
  useMobileDrawer,
  toggleFullscreen,
  requestClose,
})
</script>

<template>
  <DefineHeaderBar v-slot="{ kind }">
    <component
      :is="kind === 'sheet' ? SheetHeader : kind === 'drawer' ? DrawerHeader : DialogHeader"
      :class="
        cn(
          'shrink-0 border-b bg-popover px-6 py-4 text-left',
          kind !== 'drawer' && 'pr-10',
          isPageScrollDialog && resolved.stickyHeader && 'sticky top-0 z-10',
        )
      "
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <component
            :is="kind === 'sheet' ? SheetTitle : kind === 'drawer' ? DrawerTitle : DialogTitle"
            class="flex items-center gap-2 text-base"
          >
            <span class="truncate">{{ title }}</span>
            <Badge v-if="badge" variant="secondary" class="shrink-0">{{ badge }}</Badge>
          </component>

          <component
            :is="
              kind === 'sheet'
                ? SheetDescription
                : kind === 'drawer'
                  ? DrawerDescription
                  : DialogDescription
            "
            :class="cn('text-xs', !description && 'sr-only')"
          >
            {{ description || title }}
          </component>
        </div>

        <Button
          v-if="canToggleFullscreen && !isMobileForcedFullscreen"
          type="button"
          variant="ghost"
          size="icon-sm"
          class="-mt-1 shrink-0"
          data-slot="overlay-fullscreen-toggle"
          :aria-label="isFullscreen ? t('actions.exitFullscreen') : t('actions.fullscreen')"
          :title="isFullscreen ? t('actions.exitFullscreen') : t('actions.fullscreen')"
          @click="toggleFullscreen"
        >
          <Minimize2 v-if="isFullscreen" />
          <Maximize2 v-else />
        </Button>
      </div>
    </component>
  </DefineHeaderBar>

  <DefineBody>
    <div data-slot="overlay-body" :class="bodyScrollClass">
      <slot
        :request-close="requestClose"
        :is-fullscreen="isFullscreen"
        :is-drawer="useMobileDrawer"
      />
    </div>
  </DefineBody>

  <DefineFooterBar v-slot="{ kind }">
    <component
      :is="kind === 'sheet' ? SheetFooter : kind === 'drawer' ? DrawerFooter : DialogFooter"
      v-if="$slots.footer"
      :class="
        cn(
          'mx-0 mt-0 mb-0 shrink-0 flex-col-reverse gap-2 border-t bg-muted/50 px-6 py-3.5 sm:flex-row sm:justify-end',
          kind === 'dialog' && (isFullscreen ? 'rounded-none' : 'rounded-b-xl'),
          isPageScrollDialog && resolved.stickyFooter && 'sticky bottom-0 z-10',
        )
      "
    >
      <slot
        name="footer"
        :request-close="requestClose"
        :is-fullscreen="isFullscreen"
        :is-drawer="useMobileDrawer"
      />
    </component>
  </DefineFooterBar>

  <Drawer v-if="useMobileDrawer" :open="open" @update:open="handleOpenUpdate">
    <DrawerContent
      :class="cn('max-h-[92dvh] gap-0 p-0 overflow-hidden', resolved.contentClass)"
      @escape-key-down="handleEscapeKeyDown"
      @pointer-down-outside="handlePointerDownOutside"
    >
      <ReuseHeaderBar kind="drawer" />
      <ReuseBody />
      <ReuseFooterBar kind="drawer" />
    </DrawerContent>
  </Drawer>

  <Sheet v-else-if="isSheet" :open="open" @update:open="handleOpenUpdate">
    <SheetContent
      :side="resolved.side"
      :class="sheetClass"
      @escape-key-down="handleEscapeKeyDown"
      @pointer-down-outside="handlePointerDownOutside"
    >
      <ReuseHeaderBar kind="sheet" />
      <ReuseBody />
      <ReuseFooterBar kind="sheet" />
    </SheetContent>
  </Sheet>

  <Dialog v-else :open="open" @update:open="handleOpenUpdate">
    <DialogScrollContent
      v-if="isPageScrollDialog"
      data-slot="dialog-content"
      :class="dialogClass"
      @escape-key-down="handleEscapeKeyDown"
      @pointer-down-outside="handlePointerDownOutside"
    >
      <ReuseHeaderBar kind="dialog" />
      <ReuseBody />
      <ReuseFooterBar kind="dialog" />
    </DialogScrollContent>

    <DialogContent
      v-else
      :class="dialogClass"
      @escape-key-down="handleEscapeKeyDown"
      @pointer-down-outside="handlePointerDownOutside"
    >
      <ReuseHeaderBar kind="dialog" />
      <ReuseBody />
      <ReuseFooterBar kind="dialog" />
    </DialogContent>
  </Dialog>

  <AlertDialog v-model:open="discardConfirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t('form.unsavedTitle') }}</AlertDialogTitle>
        <AlertDialogDescription>{{ t('form.unsavedDescription') }}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t('form.keepEditing') }}</AlertDialogCancel>
        <AlertDialogAction @click="confirmDiscard">
          {{ t('form.discardChanges') }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
