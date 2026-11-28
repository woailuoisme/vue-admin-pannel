<script setup lang="ts">
import { shallowRef } from 'vue'
import type { Editor } from '@tiptap/core'
import { Link2, Unlink } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Field, FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Toggle } from '@/components/ui/toggle'
import { sanitizeLinkUrl } from '@/lib/upload'

const { editor, disabled = false } = defineProps<{
  editor: Editor
  disabled?: boolean
}>()

const emit = defineEmits<{
  'open-change': [open: boolean]
}>()

const { t } = useI18n()
const open = shallowRef(false)
const hrefDraft = shallowRef('')
const linkInvalid = shallowRef(false)

function setOpen(nextOpen: boolean) {
  open.value = nextOpen
  emit('open-change', nextOpen)
}

function syncFromSelection(nextOpen: boolean) {
  if (nextOpen && disabled) return
  setOpen(nextOpen)
  if (nextOpen) {
    hrefDraft.value = String(editor.getAttributes('link').href ?? '')
    linkInvalid.value = false
  }
}

function applyLink() {
  if (disabled) return
  const trimmed = hrefDraft.value.trim()
  if (!trimmed) {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    linkInvalid.value = false
    setOpen(false)
    return
  }

  const candidate = sanitizeLinkUrl(trimmed)
  if (!candidate) {
    linkInvalid.value = true
    return
  }

  const applied = editor.chain().focus().extendMarkRange('link').setLink({ href: candidate }).run()
  if (!applied) {
    linkInvalid.value = true
    return
  }

  linkInvalid.value = false
  setOpen(false)
}

function removeLink() {
  if (disabled) return
  editor.chain().focus().extendMarkRange('link').unsetLink().run()
  hrefDraft.value = ''
  linkInvalid.value = false
  setOpen(false)
}

function onHrefUpdate(nextVal: string | number) {
  hrefDraft.value = String(nextVal ?? '')
  linkInvalid.value = false
}
</script>

<template>
  <Popover :open="open" @update:open="syncFromSelection">
    <PopoverTrigger as-child>
      <Toggle
        size="sm"
        :model-value="editor.isActive('link')"
        :disabled="disabled"
        :aria-label="t('form.editorLink')"
      >
        <Link2 />
      </Toggle>
    </PopoverTrigger>
    <PopoverContent align="start" class="p-3">
      <form class="flex flex-col gap-2" @submit.prevent="applyLink">
        <Field :data-invalid="linkInvalid || undefined">
          <Input
            :model-value="hrefDraft"
            type="text"
            inputmode="url"
            :aria-invalid="linkInvalid ? true : undefined"
            :placeholder="t('form.editorLinkPlaceholder')"
            :aria-label="t('form.editorLink')"
            @update:model-value="onHrefUpdate"
          />
          <FieldError v-if="linkInvalid">
            {{ t('form.editorLinkInvalid') }}
          </FieldError>
        </Field>
        <div class="flex items-center justify-end gap-1.5">
          <Button
            v-if="editor.isActive('link')"
            type="button"
            variant="ghost"
            size="xs"
            @click="removeLink"
          >
            <Unlink data-icon="inline-start" />
            <span>{{ t('form.editorUnlink') }}</span>
          </Button>
          <Button type="submit" size="xs">
            {{ t('actions.confirm') }}
          </Button>
        </div>
      </form>
    </PopoverContent>
  </Popover>
</template>
