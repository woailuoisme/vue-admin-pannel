<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { Editor } from '@tiptap/core'
import { Bold, Code, Italic, Strikethrough, Underline } from '@lucide/vue'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { m } from '@/paraglide/messages'

type MarkName = 'bold' | 'italic' | 'underline' | 'strike' | 'code'

interface MarkActionDescriptor {
  name: MarkName
  label: () => string
  icon: Component
  run: (editor: Editor) => boolean
}

const MARK_ACTIONS: readonly MarkActionDescriptor[] = [
  {
    name: 'bold',
    label: () => m.form_editor_bold(),
    icon: Bold,
    run: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    name: 'italic',
    label: () => m.form_editor_italic(),
    icon: Italic,
    run: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    name: 'underline',
    label: () => m.form_editor_underline(),
    icon: Underline,
    run: (editor) => editor.chain().focus().toggleUnderline().run(),
  },
  {
    name: 'strike',
    label: () => m.form_editor_strike(),
    icon: Strikethrough,
    run: (editor) => editor.chain().focus().toggleStrike().run(),
  },
  {
    name: 'code',
    label: () => m.form_editor_inline_code(),
    icon: Code,
    run: (editor) => editor.chain().focus().toggleCode().run(),
  },
]

const { editor, disabled = false } = defineProps<{
  editor: Editor
  disabled?: boolean
}>()

const activeMarks = computed<MarkName[]>(() =>
  MARK_ACTIONS.filter((item) => editor.isActive(item.name)).map((item) => item.name),
)

function onMarksChange(next: unknown) {
  if (disabled || !Array.isArray(next)) return
  const nextSet = new Set(next.map(String))
  const prevSet = new Set<string>(activeMarks.value)
  for (const item of MARK_ACTIONS) {
    if (nextSet.has(item.name) !== prevSet.has(item.name)) {
      item.run(editor)
      break
    }
  }
}
</script>

<template>
  <ToggleGroup
    type="multiple"
    size="sm"
    :disabled="disabled"
    :model-value="activeMarks"
    @update:model-value="onMarksChange"
  >
    <ToggleGroupItem v-for="item in MARK_ACTIONS" :key="item.name" :value="item.name" :aria-label="item.label()">
      <component :is="item.icon" />
    </ToggleGroupItem>
  </ToggleGroup>
</template>
