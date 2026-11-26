<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useClipboard } from '@vueuse/core'
import { Check, Copy } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { notify } from '@/components/notification'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { highlightCode, type HighlightedToken } from '@/components/ui/code-block/highlighter'
import { cn } from 'cn'
import { resolveLabel } from '../factories'
import type { CodeEditorFieldConfig } from '../types'

const props = defineProps<{
  id: string
  modelValue: unknown
  config: CodeEditorFieldConfig
  disabled?: boolean
  invalid?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: []
}>()

const { t } = useI18n()
const textareaEl = useTemplateRef<HTMLTextAreaElement>('codeInputRef')
const highlightPreEl = useTemplateRef<HTMLPreElement>('highlightPreRef')
const gutterEl = useTemplateRef<HTMLDivElement>('gutterRef')

const highlightedLines = ref<HighlightedToken[][] | null>(null)
const { copy, copied } = useClipboard({ copiedDuring: 1500, legacy: true })

const stringValue = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))
const language = computed(() => props.config.language || 'json')
const lines = computed(() => stringValue.value.split('\n'))

watch(
  [stringValue, language],
  async ([code, lang], _prev, onCleanup) => {
    let cancelled = false
    onCleanup(() => {
      cancelled = true
    })
    if (!code) {
      highlightedLines.value = null
      return
    }
    try {
      const tokens = await highlightCode(code, lang)
      if (!cancelled) {
        highlightedLines.value = tokens
      }
    } catch {
      if (!cancelled) {
        highlightedLines.value = null
      }
    }
  },
  { immediate: true },
)

function syncScroll() {
  const src = textareaEl.value
  if (!src) return
  if (highlightPreEl.value) {
    highlightPreEl.value.scrollTop = src.scrollTop
    highlightPreEl.value.scrollLeft = src.scrollLeft
  }
  if (gutterEl.value) {
    gutterEl.value.scrollTop = src.scrollTop
  }
}

async function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Tab' || props.disabled) return
  event.preventDefault()
  const el = textareaEl.value
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  const next = `${stringValue.value.slice(0, start)}  ${stringValue.value.slice(end)}`
  emit('update:modelValue', next)
  await nextTick()
  el.setSelectionRange(start + 2, start + 2)
}

async function handleCopy() {
  if (!stringValue.value) return
  try {
    await copy(stringValue.value)
    notify.success(t('table.copyable.copied'))
  } catch {
    notify.error(t('table.copyable.failed'))
  }
}
</script>

<template>
  <div
    :class="
      cn('flex flex-col overflow-hidden rounded-lg border bg-card', invalid && 'border-destructive')
    "
  >
    <div class="flex items-center justify-between gap-2 border-b bg-muted/30 px-3 py-1.5">
      <Badge variant="outline" class="font-mono text-[11px] uppercase">
        {{ language }}
      </Badge>

      <Button
        v-if="config.copyable !== false && stringValue"
        type="button"
        variant="ghost"
        size="icon-xs"
        :aria-label="t('table.copyable.copyTooltip')"
        @click="handleCopy"
      >
        <Check v-if="copied" />
        <Copy v-else />
      </Button>
    </div>

    <div
      :class="
        cn('relative flex overflow-hidden font-mono text-xs', config.minHeightClass ?? 'min-h-44')
      "
    >
      <div
        v-if="config.lineNumbers !== false"
        ref="gutterRef"
        aria-hidden="true"
        class="w-10 shrink-0 select-none overflow-hidden border-r bg-muted/20 py-3 pr-2 text-right leading-5 text-muted-foreground tabular-nums"
      >
        <div v-for="n in lines.length" :key="n">{{ n }}</div>
      </div>

      <div class="relative flex-1 overflow-hidden">
        <pre
          ref="highlightPreRef"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 m-0 overflow-hidden p-3 leading-5 whitespace-pre font-mono text-xs"
        ><template v-if="highlightedLines"><div v-for="(lineTokens, lIdx) in highlightedLines" :key="lIdx" class="min-h-5"><span v-for="(token, tIdx) in lineTokens" :key="tIdx" :style="token.htmlStyle">{{ token.content }}</span></div></template><template v-else>{{ stringValue }}</template></pre>

        <textarea
          :id="id"
          ref="codeInputRef"
          :value="stringValue"
          :placeholder="resolveLabel(config.placeholder)"
          :disabled="disabled"
          :aria-invalid="invalid ? true : undefined"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          :class="
            cn(
              'relative z-10 h-full w-full resize-y bg-transparent p-3 font-mono text-xs leading-5 focus:outline-none',
              highlightedLines ? 'text-transparent caret-foreground' : 'text-foreground',
              config.minHeightClass ?? 'min-h-44',
            )
          "
          @scroll="syncScroll"
          @keydown="handleKeydown"
          @input="(e) => emit('update:modelValue', (e.target as HTMLTextAreaElement).value)"
          @blur="emit('blur')"
        />
      </div>
    </div>
  </div>
</template>
