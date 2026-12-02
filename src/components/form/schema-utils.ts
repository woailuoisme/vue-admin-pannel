import type { z } from 'zod'
import type { InfolistEntryConfig } from '@/components/infolist'
import { isSchemaBuilder, isSchemaLayoutKind, isSchemaNodeVisible, resolveSchemaNodes } from '@/components/schema'
import { resolveReactiveOpt } from '@/lib/layout-grid'
import type {
  BaseFormNode,
  FormFieldConfig,
  FormFieldInput,
  FormOperation,
  FormSchemaInput,
  FormSchemaNode,
  FormValues,
} from './types'

export function resolveFormNodes<TValues extends FormValues = FormValues>(
  items: readonly FormSchemaInput<TValues>[],
): FormSchemaNode<TValues>[] {
  return resolveSchemaNodes(items)
}

export function resolveFormFields<TValues extends FormValues = FormValues>(
  items: readonly FormFieldInput<TValues>[],
): FormFieldConfig<TValues>[] {
  return items.map((item) => (isSchemaBuilder(item) ? item.toConfig() : item))
}

export function isFormInfolistEntry<TValues extends FormValues = FormValues>(
  node: FormSchemaNode<TValues>,
): node is InfolistEntryConfig<TValues> {
  return 'role' in node && node.role === 'entry'
}

export function isFormFieldNode<TValues extends FormValues = FormValues>(
  node: FormSchemaNode<TValues>,
): node is FormFieldConfig<TValues> {
  return !isSchemaLayoutKind(node.kind) && node.kind !== 'wizard' && !isFormInfolistEntry(node)
}

export function hasWizardNode<TValues extends FormValues = FormValues>(
  items: readonly FormSchemaInput<TValues>[],
): boolean {
  return resolveFormNodes(items).some((node) => node.kind === 'wizard')
}

export function isFormNodeVisible<TValues extends FormValues = FormValues>(
  node: BaseFormNode<TValues>,
  values: TValues,
  operation: FormOperation = 'create',
): boolean {
  return isSchemaNodeVisible(node, values, operation)
}

function walkFormNodes<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaNode<TValues>[],
  visitor: (node: FormSchemaNode<TValues>, hidden: boolean) => boolean | void,
  parentHidden = false,
): void {
  for (const node of nodes) {
    const nodeHidden = visitor(node, parentHidden) ?? parentHidden
    if (node.kind === 'grid' || node.kind === 'section' || node.kind === 'fieldset' || node.kind === 'flex') {
      walkFormNodes(node.children as readonly FormSchemaNode<TValues>[], visitor, nodeHidden)
    } else if (node.kind === 'tabs') {
      for (const tab of node.tabs) {
        walkFormNodes(tab.children as readonly FormSchemaNode<TValues>[], visitor, nodeHidden)
      }
    } else if (node.kind === 'wizard') {
      for (const step of node.steps) {
        walkFormNodes(step.children, visitor, nodeHidden)
      }
    }
  }
}

export function collectFieldNames<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaInput<TValues>[],
): string[] {
  const names: string[] = []
  walkFormNodes(resolveFormNodes(nodes), (node) => {
    if (isFormFieldNode(node)) {
      names.push(node.name)
    }
  })
  return names
}

/** 递归收集当前配置中应剔除（dehydrated: false 或 clearOnHide 且隐藏）的字段路径 */
export function collectExcludedFieldPaths<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaNode<TValues>[],
  values: TValues,
  operation: FormOperation,
): Set<string> {
  const excluded = new Set<string>()
  walkFormNodes(nodes, (node, parentHidden) => {
    const nodeVisible = !parentHidden && isFormNodeVisible(node, values, operation)
    if (isFormFieldNode(node)) {
      const dehydratedOpt = node.dehydrated !== undefined ? resolveReactiveOpt(node.dehydrated, values) : true
      const shouldExclude =
        dehydratedOpt === false || (!nodeVisible && Boolean(node.clearOnHide || node.dehydrated !== undefined))
      if (shouldExclude) {
        excluded.add(node.name)
      }
    }
    return !nodeVisible
  })
  return excluded
}

function unsetPath(obj: FormValues, path: string) {
  const parts = path.split('.')
  let cur: unknown = obj
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (!cur || typeof cur !== 'object') return
    cur = (cur as Record<string, unknown>)[parts[i]!]
  }
  if (cur && typeof cur === 'object') {
    delete (cur as Record<string, unknown>)[parts.at(-1)!]
  }
}

export function applyDehydration<TValues extends FormValues>(
  values: TValues,
  schemaNodes: readonly FormSchemaNode<TValues>[] | undefined,
  operation: FormOperation,
): TValues {
  if (!schemaNodes?.length) return values
  const excluded = collectExcludedFieldPaths(schemaNodes, values, operation)
  if (excluded.size === 0) return values

  const clone = structuredClone(values)
  for (const path of excluded) {
    unsetPath(clone, path)
  }
  return clone
}

/** 遍历所有字段配置提取需要提交前阻断的结构化约束（如 Repeater distinct 唯一性） */
export function collectFieldConfigs<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaNode<TValues>[],
): FormFieldConfig<TValues>[] {
  const list: FormFieldConfig<TValues>[] = []
  walkFormNodes(nodes, (node) => {
    if (isFormFieldNode(node)) {
      list.push(node)
    }
  })
  return list
}

interface ZodDefLike {
  type?: string
  shape?: Record<string, unknown>
  innerType?: unknown
  element?: unknown
  in?: unknown
  out?: unknown
}

function getZodDef(schema: unknown): ZodDefLike | null {
  if (!schema || typeof schema !== 'object') return null
  const zodMeta = Reflect.get(schema, '_zod') as { def?: ZodDefLike } | undefined
  return zodMeta?.def ?? null
}

function isZodFieldRequired(fieldSchema: unknown): boolean {
  let current: unknown = fieldSchema
  let guard = 0
  while (current && guard < 8) {
    guard += 1
    const def = getZodDef(current)
    if (!def) return false
    if (def.type === 'optional' || def.type === 'default' || def.type === 'nullable') {
      return false
    }
    if (def.type === 'pipe') {
      current = def.in
      continue
    }
    return true
  }
  return false
}

/**
 * 从 Zod v4 对象校验模式自动推导出必填字段集合（含嵌套对象点路径，如 `customer.name`），
 * 减少业务层重复声明 `.required()` 的样板代码。
 */
export function extractRequiredFieldsFromZod(schema: z.ZodType<unknown> | undefined, prefix = ''): Set<string> {
  const required = new Set<string>()
  if (!schema) return required

  let current: unknown = schema
  let guard = 0
  while (current && guard < 8) {
    guard += 1
    const def = getZodDef(current)
    if (!def) break
    if (def.type === 'pipe') {
      current = def.in
      continue
    }
    if (def.type === 'optional' || def.type === 'nullable' || def.type === 'default') {
      current = def.innerType
      continue
    }
    if (def.type === 'object' && def.shape) {
      for (const [key, child] of Object.entries(def.shape)) {
        const path = prefix ? `${prefix}.${key}` : key
        if (isZodFieldRequired(child)) {
          required.add(path)
        }
        const nested = extractRequiredFieldsFromZod(child as z.ZodType<unknown>, path)
        for (const n of nested) {
          required.add(n)
        }
      }
    } else if (def.type === 'array' && def.element) {
      const arrayPrefix = prefix ? `${prefix}[]` : '[]'
      const nested = extractRequiredFieldsFromZod(def.element as z.ZodType<unknown>, arrayPrefix)
      for (const n of nested) {
        required.add(n)
      }
    }
    break
  }

  return required
}
