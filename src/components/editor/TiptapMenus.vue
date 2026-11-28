<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import type { Editor } from '@tiptap/core'
import type { EditorState } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import { BubbleMenu, FloatingMenu } from '@tiptap/vue-3/menus'
import { ImagePlus, Table2 } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import TiptapLinkPopover from './TiptapLinkPopover.vue'
import TiptapMarkToggles from './TiptapMarkToggles.vue'
import { FLOATING_BLOCK_ACTIONS, insertDefaultTable } from './tiptap-actions'
import { refreshEditorMenus } from './useTiptapEditor'

const {
  editor,
  disabled = false,
  enableBubbleMenu = true,
  enableFloatingMenu = true,
  enableTables = true,
  uploadingImage = false,
} = defineProps<{
  editor: Editor
  disabled?: boolean
  enableBubbleMenu?: boolean
  enableFloatingMenu?: boolean
  enableTables?: boolean
  uploadingImage?: boolean
}>()

const emit = defineEmits<{
  'pick-image': []
}>()

const { t } = useI18n()
const isLinkPopoverOpen = shallowRef(false)

function shouldShowBubble({
  editor: current,
  view,
  state,
  from,
  to,
}: {
  editor: Editor
  view: EditorView
  state: EditorState
  from: number
  to: number
}): boolean {
  if (disabled || !current.isEditable) return false
  if (current.isActive('image')) return false
  if (isLinkPopoverOpen.value) return true
  if (!view.hasFocus() || state.selection.empty) return false
  return state.doc.textBetween(from, to).length > 0
}

function shouldShowFloating({
  editor: current,
  state,
  view,
}: {
  editor: Editor
  state: EditorState
  view: EditorView
}): boolean {
  if (disabled || !current.isEditable || !view.hasFocus() || !state.selection.empty) {
    return false
  }
  const { $from } = state.selection
  return (
    $from.depth === 1 && $from.parent.type.name === 'paragraph' && $from.parent.childCount === 0
  )
}

watch(
  () => disabled,
  (isDisabled) => {
    if (!isDisabled) return
    isLinkPopoverOpen.value = false
    refreshEditorMenus(editor)
  },
)
</script>

<template>
  <!-- Keep detached BubbleMenu/FloatingMenu nodes inside dedicated static host containers -->
  <div class="contents">
    <div v-if="enableBubbleMenu" class="contents">
      <BubbleMenu
        :editor="editor"
        :options="{ placement: 'top', offset: 6 }"
        :should-show="shouldShowBubble"
      >
        <div
          v-show="!disabled"
          class="flex items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <TiptapMarkToggles :editor="editor" :disabled="disabled" />
          <Separator orientation="vertical" class="mx-0.5 h-4" />
          <TiptapLinkPopover
            :editor="editor"
            :disabled="disabled"
            @open-change="isLinkPopoverOpen = $event"
          />
        </div>
      </BubbleMenu>
    </div>

    <div v-if="enableFloatingMenu" class="contents">
      <FloatingMenu
        :editor="editor"
        :options="{ placement: 'right', offset: 8 }"
        :should-show="shouldShowFloating"
      >
        <div
          v-show="!disabled"
          class="flex items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <Button
            v-for="item in FLOATING_BLOCK_ACTIONS"
            :key="item.name"
            type="button"
            variant="ghost"
            size="icon-sm"
            :disabled="disabled"
            :aria-label="t(item.labelKey)"
            @click="item.run(editor)"
          >
            <component :is="item.icon" />
          </Button>
          <Button
            v-if="enableTables"
            type="button"
            variant="ghost"
            size="icon-sm"
            :disabled="disabled || editor.isActive('table')"
            :aria-label="t('form.editorInsertTable')"
            @click="insertDefaultTable(editor)"
          >
            <Table2 />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            :disabled="disabled || uploadingImage"
            :aria-label="t('form.editorInsertImage')"
            @click="emit('pick-image')"
          >
            <Spinner v-if="uploadingImage" />
            <ImagePlus v-else />
          </Button>
        </div>
      </FloatingMenu>
    </div>
  </div>
</template>
