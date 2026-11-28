import type { Component } from 'vue'
import type { Editor } from '@tiptap/core'
import {
  CodeXml,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Quote,
} from '@lucide/vue'

export interface EditorActionDescriptor {
  name: string
  labelKey: string
  icon: Component
  run: (editor: Editor) => boolean
}

export const HEADING_ACTIONS: readonly { level: 1 | 2 | 3; labelKey: string; icon: Component }[] = [
  { level: 1, labelKey: 'form.editorH1', icon: Heading1 },
  { level: 2, labelKey: 'form.editorH2', icon: Heading2 },
  { level: 3, labelKey: 'form.editorH3', icon: Heading3 },
]

export const TOOLBAR_BLOCK_ACTIONS: readonly EditorActionDescriptor[] = [
  {
    name: 'bulletList',
    labelKey: 'form.editorBulletList',
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    name: 'orderedList',
    labelKey: 'form.editorOrderedList',
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    name: 'taskList',
    labelKey: 'form.editorTaskList',
    icon: ListTodo,
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    name: 'blockquote',
    labelKey: 'form.editorBlockquote',
    icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    name: 'codeBlock',
    labelKey: 'form.editorCodeBlock',
    icon: CodeXml,
    run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
]

export const FLOATING_BLOCK_ACTIONS: readonly EditorActionDescriptor[] = [
  {
    name: 'h1',
    labelKey: 'form.editorH1',
    icon: Heading1,
    run: (editor) => editor.chain().focus().setHeading({ level: 1 }).run(),
  },
  {
    name: 'h2',
    labelKey: 'form.editorH2',
    icon: Heading2,
    run: (editor) => editor.chain().focus().setHeading({ level: 2 }).run(),
  },
  ...TOOLBAR_BLOCK_ACTIONS.filter((item) => item.name !== 'orderedList'),
]

export function insertDefaultTable(editor: Editor): boolean {
  return editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
}
