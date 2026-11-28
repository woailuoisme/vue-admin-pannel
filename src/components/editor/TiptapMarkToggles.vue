<script setup lang="ts">
import type { Component } from 'vue'
import type { Editor } from '@tiptap/core'
import { Bold, Code, Italic, Strikethrough, Underline } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Toggle } from '@/components/ui/toggle'

interface MarkActionDescriptor {
  name: 'bold' | 'italic' | 'underline' | 'strike' | 'code'
  labelKey: string
  icon: Component
  run: (editor: Editor) => boolean
}

const MARK_ACTIONS: readonly MarkActionDescriptor[] = [
  {
    name: 'bold',
    labelKey: 'form.editorBold',
    icon: Bold,
    run: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    name: 'italic',
    labelKey: 'form.editorItalic',
    icon: Italic,
    run: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    name: 'underline',
    labelKey: 'form.editorUnderline',
    icon: Underline,
    run: (editor) => editor.chain().focus().toggleUnderline().run(),
  },
  {
    name: 'strike',
    labelKey: 'form.editorStrike',
    icon: Strikethrough,
    run: (editor) => editor.chain().focus().toggleStrike().run(),
  },
  {
    name: 'code',
    labelKey: 'form.editorInlineCode',
    icon: Code,
    run: (editor) => editor.chain().focus().toggleCode().run(),
  },
]

const { editor, disabled = false } = defineProps<{
  editor: Editor
  disabled?: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <Toggle
    v-for="item in MARK_ACTIONS"
    :key="item.name"
    size="sm"
    :model-value="editor.isActive(item.name)"
    :disabled="disabled"
    :aria-label="t(item.labelKey)"
    @update:model-value="item.run(editor)"
  >
    <component :is="item.icon" />
  </Toggle>
</template>
