import { shallowRef, type Plugin, type ShallowRef } from 'vue'
import { createMongoAbility, subject } from '@casl/ability'
import { abilitiesPlugin } from '@casl/vue'
import type { AccessControlProvider } from '@/components/resource/types'
import type {
  AppAbilities,
  AppAbility,
  PermissionAction,
  PermissionRule,
  PermissionSubject,
  PermissionSubjectName,
  RoutePermissionMeta,
  RoutePermissionRule,
} from '@/types/permission'

/** 全局共享 CASL 能力实例（未登录或清空会话时默认空规则，严格 fail-closed） */
export const appAbility: AppAbility = createMongoAbility<AppAbilities>([])

const abilityRevisions = new WeakMap<AppAbility, ShallowRef<number>>()

function trackAbilityRevision(ability: AppAbility): number {
  let rev = abilityRevisions.get(ability)
  if (!rev) {
    rev = shallowRef(0)
    ability.on('update', () => {
      rev!.value += 1
    })
    abilityRevisions.set(ability, rev)
  }
  return rev.value
}

/** 全量替换当前 CASL 能力规则 */
export function updateAbilityRules(rules: readonly PermissionRule[]): void {
  appAbility.update([...rules])
}

/** 清空当前 CASL 能力规则 */
export function resetAbilityRules(): void {
  appAbility.update([])
}

/**
 * 将普通后端记录对象安全标记为 CASL Subject，避免原地修改响应式或只读对象。
 */
export function subjectWithType<T extends object>(
  subjectName: Exclude<PermissionSubjectName, 'all'>,
  record: T,
): PermissionSubject {
  return subject(subjectName, { ...record }) as PermissionSubject
}

/** 构造可供 CASL can() 消费的 Subject 参数 */
export function resolvePermissionTarget(
  subjectName: PermissionSubjectName,
  record?: unknown,
): PermissionSubject {
  if (subjectName !== 'all' && record && typeof record === 'object' && !Array.isArray(record)) {
    return subjectWithType(subjectName, record)
  }
  return subjectName
}

/** 判断指定能力实例是否允许执行目标动作（读取响应式版本以触发 Vue computed 重算） */
export function checkAbilityCan(
  ability: AppAbility,
  action: PermissionAction,
  subjectName: PermissionSubjectName,
  record?: unknown,
  field?: string,
): boolean {
  void trackAbilityRevision(ability)
  const target = resolvePermissionTarget(subjectName, record)
  return field !== undefined ? ability.can(action, target, field) : ability.can(action, target)
}

/** 检查是否满足规则列表中任意一条 */
export function checkPermissionAny(
  ability: AppAbility,
  rules: readonly RoutePermissionRule[],
): boolean {
  void trackAbilityRevision(ability)
  return rules.some((rule) =>
    checkAbilityCan(ability, rule.action, rule.subject, undefined, rule.field),
  )
}

/** 检查是否同时满足规则列表中全部条目 */
export function checkPermissionAll(
  ability: AppAbility,
  rules: readonly RoutePermissionRule[],
): boolean {
  void trackAbilityRevision(ability)
  return rules.every((rule) =>
    checkAbilityCan(ability, rule.action, rule.subject, undefined, rule.field),
  )
}

/** 统一校验单条或组合权限规则 */
export function checkPermissionMeta(ability: AppAbility, permission: RoutePermissionMeta): boolean {
  if ('any' in permission) {
    return checkPermissionAny(ability, permission.any)
  }
  if ('all' in permission) {
    return checkPermissionAll(ability, permission.all)
  }
  return checkAbilityCan(
    ability,
    permission.action,
    permission.subject,
    undefined,
    permission.field,
  )
}

/**
 * 桥接 CASL Ability 到 Resource 引擎 AccessControlProvider，
 * 作为侧边栏、⌘K 命令面板、表格行/批量动作与表单写操作的统一权限源。
 */
export function createCaslAccessControlProvider(
  ability: AppAbility = appAbility,
): AccessControlProvider {
  return {
    can: ({ resource, action, record }) =>
      checkAbilityCan(ability, action, resource as PermissionSubjectName, record),
  }
}

/** 安装 `@casl/vue` 响应式能力注入（显式通过 `useAbility` / `usePermissions` 使用） */
export const caslPlugin: Plugin = {
  install(app) {
    app.use(abilitiesPlugin, appAbility, { useGlobalProperties: false })
  },
}
