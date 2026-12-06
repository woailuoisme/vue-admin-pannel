<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { Editor } from '@tiptap/core'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Columns3,
  ImagePlus,
  Minus,
  Redo2,
  Rows3,
  Table2,
  Trash2,
  Undo2,
} from '@lucide/vue'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { Spinner } from '@/components/ui/spinner'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { m } from '@/paraglide/messages'
import TiptapLinkPopover from './TiptapLinkPopover.vue'
import TiptapMarkToggles from './TiptapMarkToggles.vue'
import { HEADING_ACTIONS, insertDefaultTable, TOOLBAR_BLOCK_ACTIONS } from './tiptap-actions'

const ALIGN_OPTIONS: readonly {
  value: 'left' | 'center' | 'right'
  label: () => string
  icon: Component
}[] = [
  { value: 'left', label: () => m.form_editor_align_left(), icon: AlignLeft },
  { value: 'center', label: () => m.form_editor_align_center(), icon: AlignCenter },
  { value: 'right', label: () => m.form_editor_align_right(), icon: AlignRight },
]

const {
  editor,
  disabled = false,
  enableTables = true,
  uploadingImage = false,
} = defineProps<{
  editor: Editor
  disabled?: boolean
  enableTables?: boolean
  uploadingImage?: boolean
}>()

const emit = defineEmits<{
  'pick-image': []
}>()

const activeHeading = computed<string | undefined>(() => {
  const active = HEADING_ACTIONS.find((item) => editor.isActive('heading', { level: item.level }))
  return active ? String(active.level) : undefined
})

const activeAlign = computed<string | undefined>(
  () => ALIGN_OPTIONS.find((item) => editor.isActive({ textAlign: item.value }))?.value,
)

const activeBlock = computed<string | undefined>(
  () => TOOLBAR_BLOCK_ACTIONS.find((item) => editor.isActive(item.name))?.name,
)

function onBlockChange(next: unknown) {
  if (disabled) return
  if (typeof next === 'string') {
    const target = TOOLBAR_BLOCK_ACTIONS.find((item) => item.name === next)
    target?.run(editor)
    return
  }
  if (activeBlock.value) {
    const current = TOOLBAR_BLOCK_ACTIONS.find((item) => item.name === activeBlock.value)
    current?.run(editor)
  }
}

function onHeadingChange(next: unknown) {
  if (disabled) return
  if (next === '1' || next === '2' || next === '3') {
    editor
      .chain()
      .focus()
      .setHeading({ level: Number(next) as 1 | 2 | 3 })
      .run()
    return
  }
  editor.chain().focus().setParagraph().run()
}

function onAlignChange(next: unknown) {
  if (disabled) return
  if (next === 'left' || next === 'center' || next === 'right') {
    editor.chain().focus().toggleTextAlign(next).run()
    return
  }
  editor.chain().focus().unsetTextAlign().run()
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-0.5 px-2 py-1.5">
    <ToggleGroup
      type="single"
      size="sm"
      :disabled="disabled"
      :model-value="activeHeading"
      @update:model-value="onHeadingChange"
    >
      <ToggleGroupItem
        v-for="item in HEADING_ACTIONS"
        :key="item.level"
        :value="String(item.level)"
        :aria-label="item.label()"
      >
        <component :is="item.icon" />
      </ToggleGroupItem>
    </ToggleGroup>

    <Separator orientation="vertical" class="mx-1 h-4" />

    <TiptapMarkToggles :editor="editor" :disabled="disabled" />

    <Separator orientation="vertical" class="mx-1 h-4" />

    <ToggleGroup
      type="single"
      size="sm"
      :disabled="disabled"
      :model-value="activeBlock"
      @update:model-value="onBlockChange"
    >
      <ToggleGroupItem
        v-for="item in TOOLBAR_BLOCK_ACTIONS"
        :key="item.name"
        :value="item.name"
        :aria-label="item.label()"
      >
        <component :is="item.icon" />
      </ToggleGroupItem>
    </ToggleGroup>
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      :disabled="disabled"
      :aria-label="m.form_editor_horizontal_rule()"
      @click="editor.chain().focus().setHorizontalRule().run()"
    >
      <Minus />
    </Button>

    <Separator orientation="vertical" class="mx-1 h-4" />

    <ToggleGroup
      type="single"
      size="sm"
      :disabled="disabled"
      :model-value="activeAlign"
      @update:model-value="onAlignChange"
    >
      <ToggleGroupItem v-for="item in ALIGN_OPTIONS" :key="item.value" :value="item.value" :aria-label="item.label()">
        <component :is="item.icon" />
      </ToggleGroupItem>
    </ToggleGroup>

    <Separator orientation="vertical" class="mx-1 h-4" />

    <TiptapLinkPopover :editor="editor" :disabled="disabled" />

    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      :disabled="disabled || uploadingImage"
      :aria-label="m.form_editor_insert_image()"
      @click="emit('pick-image')"
    >
      <Spinner v-if="uploadingImage" />
      <ImagePlus v-else />
    </Button>

    <DropdownMenu v-if="enableTables">
      <DropdownMenuTrigger as-child>
        <Button
          type="button"
          :variant="editor.isActive('table') ? 'secondary' : 'ghost'"
          size="icon-sm"
          :disabled="disabled"
          :aria-label="m.form_editor_table()"
        >
          <Table2 />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuGroup>
          <DropdownMenuItem :disabled="editor.isActive('table')" @select="insertDefaultTable(editor)">
            <Table2 />
            <span>{{ m.form_editor_insert_table() }}</span>
          </DropdownMenuItem>
          <template v-if="editor.isActive('table')">
            <DropdownMenuSeparator />
            <DropdownMenuItem @select="editor.chain().focus().addColumnAfter().run()">
              <Columns3 />
              <span>{{ m.form_editor_add_column() }}</span>
            </DropdownMenuItem>
            <DropdownMenuItem @select="editor.chain().focus().deleteColumn().run()">
              <Columns3 />
              <span>{{ m.form_editor_delete_column() }}</span>
            </DropdownMenuItem>
            <DropdownMenuItem @select="editor.chain().focus().addRowAfter().run()">
              <Rows3 />
              <span>{{ m.form_editor_add_row() }}</span>
            </DropdownMenuItem>
            <DropdownMenuItem @select="editor.chain().focus().deleteRow().run()">
              <Rows3 />
              <span>{{ m.form_editor_delete_row() }}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" @select="editor.chain().focus().deleteTable().run()">
              <Trash2 />
              <span>{{ m.form_editor_delete_table() }}</span>
            </DropdownMenuItem>
          </template>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <Separator orientation="vertical" class="mx-1 h-4" />

    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      :disabled="disabled || !editor.can().undo()"
      :aria-label="m.form_editor_undo()"
      @click="editor.chain().focus().undo().run()"
    >
      <Undo2 />
    </Button>
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      :disabled="disabled || !editor.can().redo()"
      :aria-label="m.form_editor_redo()"
      @click="editor.chain().focus().redo().run()"
    >
      <Redo2 />
    </Button>
  </div>
</template>
