import type { z } from 'zod'
import type { InfolistEntryConfig } from '@/components/infolist'
import { isSchemaBuilder, isSchemaNodeVisible, resolveSchemaNodes } from '@/components/schema'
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
  return (
    node.kind !== 'grid' &&
    node.kind !== 'section' &&
    node.kind !== 'fieldset' &&
    node.kind !== 'flex' &&
    node.kind !== 'callout' &&
    node.kind !== 'tabs' &&
    node.kind !== 'wizard' &&
    !isFormInfolistEntry(node)
  )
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

export function collectFieldNames<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaInput<TValues>[],
): string[] {
  const resolved = resolveFormNodes(nodes)
  const names: string[] = []
  for (const node of resolved) {
    if (
      node.kind === 'grid' ||
      node.kind === 'section' ||
      node.kind === 'fieldset' ||
      node.kind === 'flex'
    ) {
      names.push(...collectFieldNames(node.children as readonly FormSchemaInput<TValues>[]))
    } else if (node.kind === 'tabs') {
      for (const tab of node.tabs) {
        names.push(...collectFieldNames(tab.children as readonly FormSchemaInput<TValues>[]))
      }
    } else if (node.kind === 'wizard') {
      for (const step of node.steps) {
        names.push(...collectFieldNames(step.children))
      }
    } else if (isFormFieldNode(node)) {
      names.push(node.name)
    }
  }
  return names
}

/** 递归收集当前配置中应剔除（dehydrated: false 或 clearOnHide 且隐藏）的字段路径 */
export function collectExcludedFieldPaths<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaNode<TValues>[],
  values: TValues,
  operation: FormOperation,
  parentHidden = false,
): Set<string> {
  const excluded = new Set<string>()

  for (const node of nodes) {
    const nodeVisible = !parentHidden && isFormNodeVisible(node, values, operation)
    if (
      node.kind === 'grid' ||
      node.kind === 'section' ||
      node.kind === 'fieldset' ||
      node.kind === 'flex'
    ) {
      for (const p of collectExcludedFieldPaths(
        node.children as readonly FormSchemaNode<TValues>[],
        values,
        operation,
        !nodeVisible,
      )) {
        excluded.add(p)
      }
    } else if (node.kind === 'tabs') {
      for (const tab of node.tabs) {
        for (const p of collectExcludedFieldPaths(
          tab.children as readonly FormSchemaNode<TValues>[],
          values,
          operation,
          !nodeVisible,
        )) {
          excluded.add(p)
        }
      }
    } else if (node.kind === 'wizard') {
      for (const step of node.steps) {
        for (const p of collectExcludedFieldPaths(step.children, values, operation, !nodeVisible)) {
          excluded.add(p)
        }
      }
    } else if (isFormFieldNode(node)) {
      const dehydratedOpt =
        node.dehydrated !== undefined ? resolveReactiveOpt(node.dehydrated, values) : true
      const shouldExclude =
        dehydratedOpt === false ||
        (!nodeVisible && Boolean(node.clearOnHide || node.dehydrated !== undefined))
      if (shouldExclude) {
        excluded.add(node.name)
      }
    }
  }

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
  for (const node of nodes) {
    if (
      node.kind === 'grid' ||
      node.kind === 'section' ||
      node.kind === 'fieldset' ||
      node.kind === 'flex'
    ) {
      list.push(...collectFieldConfigs(node.children as readonly FormSchemaNode<TValues>[]))
    } else if (node.kind === 'tabs') {
      for (const tab of node.tabs) {
        list.push(...collectFieldConfigs(tab.children as readonly FormSchemaNode<TValues>[]))
      }
    } else if (node.kind === 'wizard') {
      for (const step of node.steps) list.push(...collectFieldConfigs(step.children))
    } else if (isFormFieldNode(node)) {
      list.push(node)
    }
  }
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
export function extractRequiredFieldsFromZod(
  schema: z.ZodType<unknown> | undefined,
  prefix = '',
): Set<string> {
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
    }
    break
  }

  return required
}
