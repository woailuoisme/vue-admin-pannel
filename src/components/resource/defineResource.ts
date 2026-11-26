import type { FormValues } from '@/components/form'
import type { ResolvedResourceDefinition, ResourceDefinition, ResourceRecord } from './types'

/** 声明式定义业务资源，自动补全默认 REST endpoint 与标准路由映射 */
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

  return {
    ...definition,
    endpoint,
    routes,
  }
}
