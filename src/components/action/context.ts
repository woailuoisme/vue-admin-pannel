import { inject, provide, type InjectionKey } from 'vue'
import { useActionRunner, type ActionRunner } from './useActionRunner'

const ACTION_RUNNER_KEY: InjectionKey<ActionRunner<unknown>> = Symbol('admin-action-runner')

export function provideActionRunner<TContext = unknown>(
  runner: ActionRunner<TContext>,
): ActionRunner<TContext> {
  provide(ACTION_RUNNER_KEY, runner as ActionRunner<unknown>)
  return runner
}

export function tryUseActionRunner<TContext = unknown>(): ActionRunner<TContext> | null {
  return (inject(ACTION_RUNNER_KEY, null) as ActionRunner<TContext> | null) ?? null
}

/**
 * 在交互容器（DataTableRoot / Infolist / SchemaForm / Resource 页面）建立 ActionRunner 作用域。
 * 若外层已提供 ActionRunner，则复用外层宿主；否则在当前作用域创建并挂载唯一 ActionModalHost。
 */
export function useActionScope<TContext = unknown>(
  explicitRunner?: ActionRunner<TContext>,
): { runner: ActionRunner<TContext>; ownsHost: boolean } {
  if (explicitRunner) {
    provideActionRunner(explicitRunner)
    return { runner: explicitRunner, ownsHost: false }
  }
  const injected = tryUseActionRunner<TContext>()
  if (injected) {
    return { runner: injected, ownsHost: false }
  }
  const runner = useActionRunner<TContext>()
  provideActionRunner(runner)
  return { runner, ownsHost: true }
}

/**
 * 叶子动作触发器（ActionButton / ActionGroup / CellActions / InfolistEntryShell / BulkBar）
 * 优先复用祖先提供的 scoped ActionRunner，避免每行/每条挂载重复的 ActionModalHost；
 * 仅在独立渲染且未注入任何祖先 runner 时自行兜底挂载。
 */
export function useScopedActionRunner<TContext = unknown>(
  explicitRunner?: ActionRunner<TContext>,
): { runner: ActionRunner<TContext>; ownsHost: boolean } {
  if (explicitRunner) {
    return { runner: explicitRunner, ownsHost: false }
  }
  const injected = tryUseActionRunner<TContext>()
  if (injected) {
    return { runner: injected, ownsHost: false }
  }
  return { runner: useActionRunner<TContext>(), ownsHost: true }
}
