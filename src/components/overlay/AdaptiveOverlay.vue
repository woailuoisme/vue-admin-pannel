<script setup lang="ts">
import { computed, shallowRef, watch, type Component } from 'vue'
import { createReusableTemplate, useMediaQuery } from '@vueuse/core'
import { Maximize2, Minimize2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ConfirmDialog, SafeTooltip } from '@/components/feedback'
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
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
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

const canToggleFullscreen = computed(() => resolved.value.fullscreen === 'toggle' || resolved.value.fullscreen === true)

const isMobileForcedFullscreen = computed(() => isMobileViewport.value && resolved.value.responsive === 'fullscreen')

const isFullscreen = computed(() =>
  Boolean(isMobileForcedFullscreen.value || (userFullscreen.value ?? resolved.value.fullscreen === true)),
)

const useMobileDrawer = computed(
  () => isMobileViewport.value && resolved.value.responsive === 'drawer' && resolved.value.fullscreen !== true,
)

const isSheet = computed(() => !useMobileDrawer.value && resolved.value.presentation === 'sheet')

const isPageScrollDialog = computed(
  () => !useMobileDrawer.value && !isSheet.value && resolved.value.scrollMode === 'page' && !isFullscreen.value,
)

const bodyScrollClass = computed(() => {
  if (useMobileDrawer.value || resolved.value.scrollMode === 'body' || isFullscreen.value) {
    return 'min-h-0 flex-1 overflow-y-auto px-6 py-4'
  }
  return isPageScrollDialog.value ? 'relative -z-10 px-6 py-4' : 'px-6 py-4'
})

const dialogClass = computed(() => buildDialogContentClass(resolved.value, isFullscreen.value))
const sheetClass = computed(() => buildSheetContentClass(resolved.value, isFullscreen.value))

type OverlayKind = 'dialog' | 'sheet' | 'drawer'

const OVERLAY_PARTS: Record<
  OverlayKind,
  {
    Header: Component
    Title: Component
    Description: Component
    Footer: Component
  }
> = {
  dialog: {
    Header: DialogHeader,
    Title: DialogTitle,
    Description: DialogDescription,
    Footer: DialogFooter,
  },
  sheet: {
    Header: SheetHeader,
    Title: SheetTitle,
    Description: SheetDescription,
    Footer: SheetFooter,
  },
  drawer: {
    Header: DrawerHeader,
    Title: DrawerTitle,
    Description: DrawerDescription,
    Footer: DrawerFooter,
  },
}

const [DefineHeaderBar, ReuseHeaderBar] = createReusableTemplate<{
  kind: OverlayKind
}>()
const [DefineBody, ReuseBody] = createReusableTemplate()
const [DefineFooterBar, ReuseFooterBar] = createReusableTemplate<{
  kind: OverlayKind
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

/** Reka UI DismissableLayer 会将传送到 body 的外部 AlertDialog 交互与 Esc 视为底层覆盖层的外部关闭事件，需拦截放行 */
function isDismissGuarded(): boolean {
  return (
    discardConfirmOpen.value ||
    (typeof document !== 'undefined' && Boolean(document.body.querySelector('[role="alertdialog"]')))
  )
}

function handleEscapeKeyDown(event: Event) {
  if (isDismissGuarded()) {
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
  if (isDismissGuarded() || !resolved.value.closeOnClickOutside) {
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
      :is="OVERLAY_PARTS[kind].Header"
      :class="
        cn(
          'shrink-0 border-b bg-popover px-6 py-4 text-left',
          kind !== 'drawer' && 'pr-10',
          isPageScrollDialog && resolved.stickyHeader && 'sticky top-0',
        )
      "
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <component :is="OVERLAY_PARTS[kind].Title" class="flex items-center gap-2 text-base">
            <span class="truncate">{{ title }}</span>
            <Badge v-if="badge" variant="secondary" class="shrink-0">{{ badge }}</Badge>
          </component>

          <component :is="OVERLAY_PARTS[kind].Description" :class="cn('text-xs', !description && 'sr-only')">
            {{ description || title }}
          </component>
        </div>

        <SafeTooltip
          v-if="canToggleFullscreen && !isMobileForcedFullscreen"
          :content="isFullscreen ? t('actions.exitFullscreen') : t('actions.fullscreen')"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="-mt-1 shrink-0"
            data-slot="overlay-fullscreen-toggle"
            :aria-label="isFullscreen ? t('actions.exitFullscreen') : t('actions.fullscreen')"
            @click="toggleFullscreen"
          >
            <Minimize2 v-if="isFullscreen" />
            <Maximize2 v-else />
          </Button>
        </SafeTooltip>
      </div>
    </component>
  </DefineHeaderBar>

  <DefineBody>
    <div data-slot="overlay-body" :class="bodyScrollClass">
      <slot :request-close="requestClose" :is-fullscreen="isFullscreen" :is-drawer="useMobileDrawer" />
    </div>
  </DefineBody>

  <DefineFooterBar v-slot="{ kind }">
    <component
      :is="OVERLAY_PARTS[kind].Footer"
      v-if="$slots.footer"
      :class="
        cn(
          'mx-0 mt-0 mb-0 shrink-0 flex-col-reverse gap-2 border-t bg-muted px-6 py-3.5 sm:flex-row sm:justify-end',
          kind === 'dialog' && (isFullscreen ? 'rounded-none' : 'rounded-b-xl'),
          isPageScrollDialog && resolved.stickyFooter && 'sticky bottom-0',
        )
      "
    >
      <slot name="footer" :request-close="requestClose" :is-fullscreen="isFullscreen" :is-drawer="useMobileDrawer" />
    </component>
  </DefineFooterBar>

  <Drawer v-if="useMobileDrawer" :open="open" @update:open="handleOpenUpdate">
    <DrawerContent
      :class="
        cn(
          'max-h-[92dvh] gap-0 p-0 overflow-hidden',
          isFullscreen && 'h-dvh max-h-dvh rounded-none border-0',
          resolved.contentClass,
        )
      "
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

  <ConfirmDialog
    v-model:open="discardConfirmOpen"
    :title="t('form.unsavedTitle')"
    :description="t('form.unsavedDescription')"
    :cancel-label="t('form.keepEditing')"
    :confirm-label="t('form.discardChanges')"
    @confirm="confirmDiscard"
  />
</template>
