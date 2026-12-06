import type { Component } from 'vue'
import type { Editor } from '@tiptap/core'
import { CodeXml, Heading1, Heading2, Heading3, List, ListOrdered, ListTodo, Quote } from '@lucide/vue'
import { m } from '@/paraglide/messages'

export interface EditorActionDescriptor {
  name: string
  label: () => string
  icon: Component
  run: (editor: Editor) => boolean
}

export const HEADING_ACTIONS: readonly { level: 1 | 2 | 3; label: () => string; icon: Component }[] = [
  { level: 1, label: () => m.form_editor_h1(), icon: Heading1 },
  { level: 2, label: () => m.form_editor_h2(), icon: Heading2 },
  { level: 3, label: () => m.form_editor_h3(), icon: Heading3 },
]

export const TOOLBAR_BLOCK_ACTIONS: readonly EditorActionDescriptor[] = [
  {
    name: 'bulletList',
    label: () => m.form_editor_bullet_list(),
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    name: 'orderedList',
    label: () => m.form_editor_ordered_list(),
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    name: 'taskList',
    label: () => m.form_editor_task_list(),
    icon: ListTodo,
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    name: 'blockquote',
    label: () => m.form_editor_blockquote(),
    icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    name: 'codeBlock',
    label: () => m.form_editor_code_block(),
    icon: CodeXml,
    run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
]

export const FLOATING_BLOCK_ACTIONS: readonly EditorActionDescriptor[] = [
  {
    name: 'h1',
    label: () => m.form_editor_h1(),
    icon: Heading1,
    run: (editor) => editor.chain().focus().setHeading({ level: 1 }).run(),
  },
  {
    name: 'h2',
    label: () => m.form_editor_h2(),
    icon: Heading2,
    run: (editor) => editor.chain().focus().setHeading({ level: 2 }).run(),
  },
  ...TOOLBAR_BLOCK_ACTIONS.filter((item) => item.name !== 'orderedList'),
]

export function insertDefaultTable(editor: Editor): boolean {
  return editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
}
