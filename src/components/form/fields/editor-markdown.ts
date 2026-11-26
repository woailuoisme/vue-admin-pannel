import { h, type VNode } from 'vue'

export interface TextSnippetSpec {
  prefix: string
  suffix?: string
  placeholder: string
  linePrefix?: boolean
}

export function applyTextSnippet(
  source: string,
  selectionStart: number,
  selectionEnd: number,
  spec: TextSnippetSpec,
): { nextValue: string; nextCursorStart: number; nextCursorEnd: number } {
  const start = Math.max(0, Math.min(selectionStart, source.length))
  const end = Math.max(start, Math.min(selectionEnd, source.length))
  const selected = source.slice(start, end)

  if (spec.linePrefix) {
    const lineStart = source.lastIndexOf('\n', Math.max(0, start - 1)) + 1
    const target = source.slice(lineStart, end) || spec.placeholder
    const replacement = `${spec.prefix}${target}`
    const nextValue = source.slice(0, lineStart) + replacement + source.slice(end)
    return {
      nextValue,
      nextCursorStart: lineStart + spec.prefix.length,
      nextCursorEnd: lineStart + replacement.length,
    }
  }

  const suffix = spec.suffix ?? ''
  const inner = selected || spec.placeholder
  const inserted = `${spec.prefix}${inner}${suffix}`
  const nextValue = source.slice(0, start) + inserted + source.slice(end)
  return {
    nextValue,
    nextCursorStart: start + spec.prefix.length,
    nextCursorEnd: start + spec.prefix.length + inner.length,
  }
}

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`|\[[^\]]+\]\([^)]+\))/g

function isSafeLinkHref(rawHref: string): boolean {
  const trimmed = rawHref.trim().toLowerCase()
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  )
}

function renderInlineMarkdown(text: string): Array<string | VNode> {
  const parts = text.split(INLINE_TOKEN_RE)
  const nodes: Array<string | VNode> = []
  for (const part of parts) {
    if (!part) continue
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(h('strong', { class: 'font-semibold' }, part.slice(2, -2)))
    } else if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      nodes.push(h('em', { class: 'italic' }, part.slice(1, -1)))
    } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      nodes.push(
        h(
          'code',
          { class: 'rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]' },
          part.slice(1, -1),
        ),
      )
    } else if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const splitIdx = part.indexOf('](')
      const label = part.slice(1, splitIdx)
      const href = part.slice(splitIdx + 2, -1)
      if (isSafeLinkHref(href)) {
        nodes.push(
          h(
            'a',
            {
              href,
              target: '_blank',
              rel: 'noopener noreferrer',
              class: 'text-primary underline underline-offset-4',
            },
            label,
          ),
        )
      } else {
        nodes.push(label)
      }
    } else {
      nodes.push(part)
    }
  }
  return nodes
}

/**
 * Safely parses common Markdown constructs into pure Vue VNodes (never uses raw v-html).
 */
export function renderMarkdownVNodes(source: string): VNode[] {
  const lines = source.replaceAll('\r\n', '\n').split('\n')
  const blocks: VNode[] = []
  let idx = 0

  while (idx < lines.length) {
    const line = lines[idx]!
    const trimmed = line.trim()

    if (!trimmed) {
      idx += 1
      continue
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = []
      idx += 1
      while (idx < lines.length && !lines[idx]!.trim().startsWith('```')) {
        codeLines.push(lines[idx]!)
        idx += 1
      }
      idx += 1
      blocks.push(
        h(
          'pre',
          { class: 'overflow-x-auto rounded-md border bg-muted/60 p-3 font-mono text-xs' },
          h('code', codeLines.join('\n')),
        ),
      )
      continue
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push(h('hr', { class: 'my-2 border-border' }))
      idx += 1
      continue
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed)
    if (headingMatch) {
      const level = headingMatch[1]!.length
      const content = renderInlineMarkdown(headingMatch[2]!)
      const tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3'
      const cls =
        level === 1
          ? 'text-lg font-bold tracking-tight'
          : level === 2
            ? 'text-base font-semibold'
            : 'text-sm font-semibold'
      blocks.push(h(tag, { class: cls }, content))
      idx += 1
      continue
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = []
      while (idx < lines.length && lines[idx]!.trim().startsWith('> ')) {
        quoteLines.push(lines[idx]!.trim().slice(2))
        idx += 1
      }
      blocks.push(
        h(
          'blockquote',
          { class: 'border-l-2 border-primary/50 pl-3 text-sm text-muted-foreground italic' },
          renderInlineMarkdown(quoteLines.join(' ')),
        ),
      )
      continue
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: VNode[] = []
      while (idx < lines.length && /^[-*]\s+/.test(lines[idx]!.trim())) {
        const text = lines[idx]!.trim().replace(/^[-*]\s+/, '')
        items.push(h('li', renderInlineMarkdown(text)))
        idx += 1
      }
      blocks.push(h('ul', { class: 'list-disc pl-5 text-sm' }, items))
      continue
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: VNode[] = []
      while (idx < lines.length && /^\d+\.\s+/.test(lines[idx]!.trim())) {
        const text = lines[idx]!.trim().replace(/^\d+\.\s+/, '')
        items.push(h('li', renderInlineMarkdown(text)))
        idx += 1
      }
      blocks.push(h('ol', { class: 'list-decimal pl-5 text-sm' }, items))
      continue
    }

    blocks.push(h('p', { class: 'text-sm leading-relaxed' }, renderInlineMarkdown(trimmed)))
    idx += 1
  }

  return blocks
}
