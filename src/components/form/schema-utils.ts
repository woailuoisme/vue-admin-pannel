import type { z } from 'zod'
import type { InfolistEntryConfig } from '@/components/infolist'
import { isSchemaLayoutKind, isSchemaNodeVisible, resolveSchemaNodes } from '@/components/schema'
import { toAlternateArrayPaths } from '@/lib/form-errors'
import { resolveLabel, resolveReactiveOpt } from '@/lib/reactive'
import type {
  BaseFormField,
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
  return resolveSchemaNodes(items)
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

function parsePathSegments(path: string): string[] {
  return path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean)
}

function getPathValue(obj: FormValues, path: string): unknown {
  const parts = parsePathSegments(path)
  let cur: unknown = obj
  for (const part of parts) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[part]
  }
  return cur
}

interface WalkFormNodeState<TValues extends FormValues> {
  hidden: boolean
  clearOnHide: boolean
  pathPrefix: string
  scopeValues?: TValues
}

interface WalkFormNodesOptions<TValues extends FormValues> {
  rootValues?: TValues
  includeNestedItems?: boolean
}

function walkFormNodes<TValues extends FormValues = FormValues>(
  nodes: readonly FormSchemaNode<TValues>[],
  visitor: (node: FormSchemaNode<TValues>, state: WalkFormNodeState<TValues>, fullPath: string) => boolean | void,
  state: WalkFormNodeState<TValues> = { hidden: false, clearOnHide: false, pathPrefix: '' },
  options: WalkFormNodesOptions<TValues> = {},
): void {
  const scopeValues = state.scopeValues ?? options.rootValues
  for (const node of nodes) {
    const fullPath =
      isFormFieldNode(node) && state.pathPrefix
        ? `${state.pathPrefix}.${node.name}`
        : isFormFieldNode(node)
          ? node.name
          : state.pathPrefix
    const nodeHidden = visitor(node, { ...state, scopeValues }, fullPath) ?? state.hidden
    const nextClearOnHide = state.clearOnHide || Boolean(node.clearOnHide)
    const childBaseState: WalkFormNodeState<TValues> = {
      hidden: nodeHidden,
      clearOnHide: nextClearOnHide,
      pathPrefix: state.pathPrefix,
      scopeValues,
    }

    if (node.kind === 'grid' || node.kind === 'section' || node.kind === 'fieldset' || node.kind === 'flex') {
      walkFormNodes(node.children as readonly FormSchemaNode<TValues>[], visitor, childBaseState, options)
    } else if (node.kind === 'tabs') {
      for (const tab of node.tabs) {
        walkFormNodes(tab.children as readonly FormSchemaNode<TValues>[], visitor, childBaseState, options)
      }
    } else if (node.kind === 'wizard') {
      for (const step of node.steps) {
        walkFormNodes(step.children, visitor, childBaseState, options)
      }
    } else if (options.includeNestedItems && options.rootValues && node.kind === 'repeater') {
      const list = getPathValue(options.rootValues, fullPath)
      if (Array.isArray(list)) {
        for (let idx = 0; idx < list.length; idx += 1) {
          const row = list[idx]
          const rowScope = (
            row && typeof row === 'object' ? { ...options.rootValues, ...(row as FormValues) } : options.rootValues
          ) as TValues
          walkFormNodes(
            node.fields as readonly FormSchemaNode<TValues>[],
            visitor,
            {
              hidden: nodeHidden,
              clearOnHide: nextClearOnHide,
              pathPrefix: `${fullPath}[${idx}]`,
              scopeValues: rowScope,
            },
            options,
          )
        }
      }
    } else if (options.includeNestedItems && options.rootValues && node.kind === 'builder') {
      const list = getPathValue(options.rootValues, fullPath)
      if (Array.isArray(list)) {
        const blockMap = new Map(node.blocks.map((block) => [block.type, block]))
        for (let idx = 0; idx < list.length; idx += 1) {
          const entry = list[idx]
          if (!entry || typeof entry !== 'object') continue
          const blockType = String((entry as { type?: unknown }).type ?? '')
          const block = blockMap.get(blockType)
          if (!block) continue
          const blockData = (entry as { data?: unknown }).data
          const rowScope = (
            blockData && typeof blockData === 'object'
              ? { ...options.rootValues, ...(blockData as FormValues) }
              : options.rootValues
          ) as TValues
          walkFormNodes(
            block.fields as readonly FormSchemaNode<TValues>[],
            visitor,
            {
              hidden: nodeHidden,
              clearOnHide: nextClearOnHide,
              pathPrefix: `${fullPath}[${idx}].data`,
              scopeValues: rowScope,
            },
            options,
          )
        }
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
  walkFormNodes(
    nodes,
    (node, state, fullPath) => {
      const scope = state.scopeValues ?? values
      const nodeVisible = !state.hidden && isFormNodeVisible(node, scope, operation)
      const effectiveClearOnHide = state.clearOnHide || Boolean(node.clearOnHide)
      if (isFormFieldNode(node)) {
        const dehydratedOpt = node.dehydrated !== undefined ? resolveReactiveOpt(node.dehydrated, scope) : true
        const shouldExclude =
          dehydratedOpt === false || (!nodeVisible && Boolean(effectiveClearOnHide || node.dehydrated !== undefined))
        if (shouldExclude) {
          excluded.add(fullPath)
        }
      }
      return !nodeVisible
    },
    undefined,
    { rootValues: values, includeNestedItems: true },
  )
  return excluded
}

function unsetPath(obj: FormValues, path: string) {
  const parts = parsePathSegments(path)
  if (parts.length === 0) return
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

const NON_LABELABLE_FIELD_KINDS = new Set<FormFieldConfig['kind']>([
  'checkbox-list',
  'radio',
  'toggle-buttons',
  'key-value',
  'repeater',
  'builder',
  'slider',
  'file-upload',
  'rich-editor',
  'markdown',
  'tags',
  'otp',
  'custom',
])

export function shouldOmitFieldLabelFor(config: FormFieldConfig): boolean {
  if (config.kind === 'switch' || config.kind === 'checkbox') {
    return Boolean(config.inlineLabelText)
  }
  return NON_LABELABLE_FIELD_KINDS.has(config.kind)
}

export interface ResolvedFormFieldMeta {
  label?: string
  description?: string
  hint?: string
  required: boolean
  disabled: boolean
  omitLabelFor: boolean
}

export function resolveFormFieldMeta(options: {
  config: FormFieldConfig
  values: FormValues
  operation: FormOperation
  requiredFieldPaths: ReadonlySet<string>
  lookupPaths: readonly string[]
  parentDisabled?: boolean
}): ResolvedFormFieldMeta {
  const { config, values, operation, requiredFieldPaths, lookupPaths, parentDisabled = false } = options
  const regular = config.kind === 'hidden' ? null : (config as BaseFormField)
  const disabled =
    parentDisabled || operation === 'view' || Boolean(config.disabled && resolveReactiveOpt(config.disabled, values))
  const required = !regular
    ? false
    : regular.required !== undefined
      ? Boolean(regular.required)
      : lookupPaths.some((path) => requiredFieldPaths.has(path))

  return {
    label: resolveLabel(regular?.label),
    description: resolveLabel(regular?.description),
    hint: resolveLabel(regular?.hint),
    required,
    disabled,
    omitLabelFor: shouldOmitFieldLabelFor(config),
  }
}

export function matchesFieldPath(targetName: string, candidatePath: string): boolean {
  return toAlternateArrayPaths(targetName).some(
    (prefix) =>
      candidatePath === prefix || candidatePath.startsWith(`${prefix}.`) || candidatePath.startsWith(`${prefix}[`),
  )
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
