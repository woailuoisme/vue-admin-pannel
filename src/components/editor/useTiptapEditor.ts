import { readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { isEqual } from 'es-toolkit'
import {
  mergeAttributes,
  nodeInputRule,
  type AnyExtension,
  type Editor as CoreEditor,
  type JSONContent,
} from '@tiptap/core'
import { FileHandler } from '@tiptap/extension-file-handler'
import { Image, inputRegex as imageInputRegex } from '@tiptap/extension-image'
import { Link } from '@tiptap/extension-link'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { TableKit } from '@tiptap/extension-table'
import { TextAlign } from '@tiptap/extension-text-align'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { StarterKit } from '@tiptap/starter-kit'
import { useEditor, type Editor } from '@tiptap/vue-3'
import { cn } from 'cn'
import { uploadFileWithUppy } from '@/lib/upload'
import { isSafeLinkUrl, sanitizeUploadedUrl } from '@/lib/url'

export type EditorOutputFormat = 'html' | 'json' | 'markdown'

export interface UseTiptapEditorOptions {
  id?: MaybeRefOrGetter<string | undefined>
  modelValue: MaybeRefOrGetter<unknown>
  outputFormat: MaybeRefOrGetter<EditorOutputFormat>
  placeholder?: MaybeRefOrGetter<string>
  disabled?: MaybeRefOrGetter<boolean>
  invalid?: MaybeRefOrGetter<boolean>
  minHeightClass?: MaybeRefOrGetter<string>
  maxLength?: MaybeRefOrGetter<number | undefined>
  uploadEndpoint?: MaybeRefOrGetter<string | undefined>
  pauseModelSync?: MaybeRefOrGetter<boolean>
  /** 挂载期扩展开关（变更需重挂载编辑器） */
  enableTables?: boolean
  onUpdate: (value: string | JSONContent) => void
  onBlur?: () => void
}

const SAFE_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

const SafeLink = Link.extend({
  parseMarkdown(token, helpers) {
    const rawHref = String(token.href ?? '')
    if (!isSafeLinkUrl(rawHref)) {
      return helpers.parseInline(token.tokens || [])
    }
    return helpers.applyMark('link', helpers.parseInline(token.tokens || []), {
      href: rawHref,
      title: token.title || null,
    })
  },
  renderHTML({ HTMLAttributes }) {
    const href = String(HTMLAttributes.href ?? '')
    if (!isSafeLinkUrl(href)) {
      return ['span', {}, 0]
    }
    return ['a', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },
})

const SafeImage = Image.extend({
  parseHTML() {
    const allowBase64 = Boolean(this.options.allowBase64)
    return [
      {
        tag: allowBase64 ? 'img[src]' : 'img[src]:not([src*=";base64,"])',
        getAttrs: (dom) => {
          const src = dom instanceof Element ? (dom.getAttribute('src') ?? '') : ''
          return sanitizeUploadedUrl(src, { allowBase64 }) ? null : false
        },
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    const allowBase64 = Boolean(this.options.allowBase64)
    const safeSrc = sanitizeUploadedUrl(String(HTMLAttributes.src ?? ''), { allowBase64 })
    return [
      'img',
      mergeAttributes(this.options.HTMLAttributes, {
        ...HTMLAttributes,
        src: safeSrc,
      }),
    ]
  },
  parseMarkdown(token, helpers) {
    const allowBase64 = Boolean(this.options.allowBase64)
    const safeSrc = sanitizeUploadedUrl(String(token.href ?? ''), { allowBase64 })
    if (!safeSrc) {
      return []
    }
    return helpers.createNode('image', {
      src: safeSrc,
      title: token.title || null,
      alt: token.text || null,
    })
  },
  addInputRules() {
    return [
      nodeInputRule({
        find: imageInputRegex,
        type: this.type,
        getAttributes: (match) => {
          const allowBase64 = Boolean(this.options.allowBase64)
          const safeSrc = sanitizeUploadedUrl(match[3] ?? '', { allowBase64 })
          if (!safeSrc) return false
          return {
            src: safeSrc,
            alt: match[2],
            title: match[4],
          }
        },
      }),
    ]
  },
})

interface FormatAdapter {
  contentType: EditorOutputFormat
  normalize: (raw: unknown) => string | JSONContent
  serialize: (editor: Editor) => string | JSONContent
  equals: (editor: Editor, incoming: unknown) => boolean
}

const FORMAT_ADAPTERS: Record<EditorOutputFormat, FormatAdapter> = {
  html: {
    contentType: 'html',
    normalize: (raw) => (raw == null ? '' : String(raw)),
    serialize: (editor) => editor.getHTML(),
    equals: (editor, incoming) => editor.getHTML() === (incoming == null ? '' : String(incoming)),
  },
  markdown: {
    contentType: 'markdown',
    normalize: (raw) => (raw == null ? '' : String(raw)),
    serialize: (editor) => editor.getMarkdown(),
    equals: (editor, incoming) => editor.getMarkdown() === (incoming == null ? '' : String(incoming)),
  },
  json: {
    contentType: 'json',
    normalize: (raw) => (raw && typeof raw === 'object' ? (raw as JSONContent) : ''),
    serialize: (editor) => editor.getJSON(),
    equals: (editor, incoming) => {
      const incomingJson = incoming && typeof incoming === 'object' ? incoming : {}
      return isEqual(editor.getJSON(), incomingJson)
    },
  },
}

function getCharacterCountExtension(instance: Editor) {
  return instance.extensionManager.extensions.find((ext) => ext.name === 'characterCount')
}

export function refreshEditorMenus(instance: CoreEditor): void {
  if (instance.isDestroyed) return
  instance.view.dispatch(instance.state.tr.setMeta('tiptapMenusDisabled', true))
}

export function useTiptapEditor(options: UseTiptapEditorOptions) {
  const isUploadingImage = shallowRef(false)
  const uploadError = shallowRef<string | null>(null)

  function buildEditorAttributes(): Record<string, string> {
    const attrs: Record<string, string> = {
      class: cn(toValue(options.minHeightClass) || 'min-h-44'),
    }
    const elementId = toValue(options.id)
    if (elementId) {
      attrs.id = elementId
    }
    if (toValue(options.invalid)) {
      attrs['aria-invalid'] = 'true'
    }
    return attrs
  }

  async function uploadAndInsertImages(instance: Editor, files: File[], insertAtPos?: number): Promise<void> {
    if (instance.isDestroyed || toValue(options.disabled) || !instance.isEditable) return

    const imageFiles = files.filter((f) => SAFE_IMAGE_MIME_TYPES.includes(f.type))
    if (imageFiles.length === 0) return

    uploadError.value = null
    isUploadingImage.value = true
    try {
      const uploadedItems = await Promise.all(
        imageFiles.map((file) =>
          uploadFileWithUppy(file, {
            endpoint: toValue(options.uploadEndpoint),
            accept: SAFE_IMAGE_MIME_TYPES.join(','),
          }),
        ),
      )

      if (instance.isDestroyed || toValue(options.disabled) || !instance.isEditable) {
        return
      }

      const imageNodes = uploadedItems
        .map((uploaded) => ({
          type: 'image' as const,
          attrs: {
            src: sanitizeUploadedUrl(uploaded.url, { allowBase64: false }),
            alt: uploaded.name,
          },
        }))
        .filter((node) => Boolean(node.attrs.src))

      if (imageNodes.length === 0) return

      if (typeof insertAtPos === 'number') {
        instance.chain().focus().insertContentAt(insertAtPos, imageNodes).run()
      } else {
        instance.chain().focus().insertContent(imageNodes).run()
      }
    } catch (error) {
      uploadError.value = error instanceof Error ? error.message : String(error)
    } finally {
      isUploadingImage.value = false
    }
  }

  const initialFormat = toValue(options.outputFormat)
  const initialAdapter = FORMAT_ADAPTERS[initialFormat]
  const initialLimit = toValue(options.maxLength)
  const extensions: AnyExtension[] = [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: false,
      dropcursor: { width: 2 },
    }),
    SafeLink.configure({
      openOnClick: false,
      autolink: true,
      markdownLinks: true,
      HTMLAttributes: {
        rel: 'noopener noreferrer',
        target: '_blank',
        class: 'text-primary underline underline-offset-4',
      },
      isAllowedUri: (url) => isSafeLinkUrl(url),
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    SafeImage.configure({
      allowBase64: false,
      HTMLAttributes: {
        class: 'my-2 max-h-80 rounded-lg border object-contain',
      },
    }),
    FileHandler.configure({
      allowedMimeTypes: SAFE_IMAGE_MIME_TYPES,
      consumePasteEvent: true,
      onDrop: (currentEditor, files, pos) => {
        void uploadAndInsertImages(currentEditor as Editor, files, pos)
      },
      onPaste: (currentEditor, files) => {
        if (files.length > 0) {
          void uploadAndInsertImages(currentEditor as Editor, files)
        }
      },
    }),
    Placeholder.configure({
      placeholder: () => (options.placeholder ? toValue(options.placeholder) : ''),
    }),
    CharacterCount.configure({
      limit: initialLimit ?? null,
      autoTrim: false,
    }),
    ...(options.enableTables === false
      ? []
      : [
          TableKit.configure({
            table: { resizable: true },
          }),
        ]),
    Markdown,
  ]

  const editor = useEditor({
    content: initialAdapter.normalize(toValue(options.modelValue)),
    contentType: initialAdapter.contentType,
    editable: !toValue(options.disabled),
    editorProps: {
      attributes: buildEditorAttributes(),
    },
    extensions,
    onUpdate: ({ editor: currentEditor }) => {
      const adapter = FORMAT_ADAPTERS[toValue(options.outputFormat)]
      options.onUpdate(adapter.serialize(currentEditor as Editor))
    },
    onBlur: () => {
      options.onBlur?.()
    },
  })

  watch(
    () => toValue(options.disabled),
    (disabled) => {
      editor.value?.setEditable(!disabled, false)
    },
  )

  watch(
    () => [toValue(options.id), toValue(options.invalid), toValue(options.minHeightClass)],
    () => {
      editor.value?.setOptions({
        editorProps: {
          attributes: buildEditorAttributes(),
        },
      })
    },
  )

  watch(
    () => toValue(options.maxLength),
    (nextLimit) => {
      const current = editor.value
      if (!current) return
      const charExt = getCharacterCountExtension(current)
      if (charExt) {
        charExt.options.limit = nextLimit ?? null
      }
    },
  )

  function syncIncomingToEditor(incoming: unknown) {
    const current = editor.value
    const adapter = FORMAT_ADAPTERS[toValue(options.outputFormat)]
    if (!current || adapter.equals(current, incoming)) return

    const charExt = getCharacterCountExtension(current)
    const previousLimit = charExt ? charExt.options.limit : undefined
    if (charExt) {
      charExt.options.limit = null
    }
    try {
      current.commands.setContent(adapter.normalize(incoming), {
        emitUpdate: false,
        contentType: adapter.contentType,
      })
    } finally {
      if (charExt) {
        charExt.options.limit = previousLimit ?? null
      }
    }
  }

  watch(
    () => [toValue(options.modelValue), Boolean(toValue(options.pauseModelSync))] as const,
    ([incoming, paused], prev) => {
      if (paused) return
      // Re-sync when leaving paused (source) mode or when incoming modelValue changed externally
      if (prev?.[1] || incoming !== prev?.[0]) {
        syncIncomingToEditor(incoming)
      }
    },
  )

  async function pickAndUploadImage(file: File): Promise<void> {
    if (!editor.value || toValue(options.disabled)) return
    await uploadAndInsertImages(editor.value, [file])
  }

  return {
    editor,
    isUploadingImage: readonly(isUploadingImage),
    uploadError: readonly(uploadError),
    pickAndUploadImage,
    syncFromModel: () => syncIncomingToEditor(toValue(options.modelValue)),
  }
}
