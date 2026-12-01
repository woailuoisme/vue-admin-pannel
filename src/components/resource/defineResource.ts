import type { FormValues } from '@/components/form'
import { i18n } from '@/locales'
import type {
  ResolvedResourceDefinition,
  ResourceDefinition,
  ResourceMetaConfig,
  ResourceRecord,
} from './types'

/** 声明式定义业务资源，自动补全默认 REST endpoint、标准路由映射与约定式 i18n 键 */
export function defineResource<
  TItem extends ResourceRecord,
  TDetail extends ResourceRecord = TItem,
  TCreate = Partial<TItem>,
  TPatch extends object = Partial<TItem>,
  TForm extends FormValues = FormValues,
  TDeps = undefined,
>(
  definition: ResourceDefinition<TItem, TDetail, TCreate, TPatch, TForm, TDeps>,
): ResolvedResourceDefinition<TItem, TDetail, TCreate, TPatch, TForm, TDeps> {
  const endpoint = definition.endpoint ?? definition.name
  const routes = definition.routes ?? {
    list: `/${definition.name}`,
    ...(definition.show ? { show: (id: string) => `/${definition.name}/${id}` } : {}),
  }
  const prefix = definition.i18nPrefix

  const meta: ResourceMetaConfig = {
    icon: definition.meta.icon,
    label: definition.meta.label ?? (() => i18n.global.t(`nav.${prefix ?? definition.name}`)),
    title: definition.meta.title ?? (() => i18n.global.t(`${prefix ?? definition.name}.title`)),
    description:
      definition.meta.description ??
      (prefix ? () => i18n.global.t(`${prefix}.description`) : undefined),
    searchPlaceholder:
      definition.meta.searchPlaceholder ??
      (prefix ? () => i18n.global.t(`${prefix}.searchPlaceholder`) : undefined),
    createLabel:
      definition.meta.createLabel ??
      (prefix ? () => i18n.global.t(`${prefix}.createBtn`) : undefined),
  }

  const messages =
    definition.messages ??
    (prefix
      ? {
          created: () => i18n.global.t(`${prefix}.messages.created`),
          updated: () => i18n.global.t(`${prefix}.messages.updated`),
          deleted: () => i18n.global.t(`${prefix}.messages.deleted`),
        }
      : undefined)

  return {
    ...definition,
    endpoint,
    routes,
    meta,
    messages,
  }
}
