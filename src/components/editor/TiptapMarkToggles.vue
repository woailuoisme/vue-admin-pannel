<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { Editor } from '@tiptap/core'
import { Bold, Code, Italic, Strikethrough, Underline } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type MarkName = 'bold' | 'italic' | 'underline' | 'strike' | 'code'

interface MarkActionDescriptor {
  name: MarkName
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
    <ToggleGroupItem v-for="item in MARK_ACTIONS" :key="item.name" :value="item.name" :aria-label="t(item.labelKey)">
      <component :is="item.icon" />
    </ToggleGroupItem>
  </ToggleGroup>
</template>
