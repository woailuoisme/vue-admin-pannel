import type { RouterScrollBehavior } from 'vue-router'

/**
 * 统一路由滚动行为：
 * - 前进/后退优先恢复浏览器记录的 savedPosition
 * - 带 #hash 时平滑定位到锚点
 * - 同路径仅 query 变更（如表格分页/筛选/排序）保持当前位置
 * - 跨路径跳转或首次进入重置到页面顶部
 */
export const appScrollBehavior: RouterScrollBehavior = (to, from, savedPosition) => {
  if (savedPosition) {
    return savedPosition
  }
  if (to.hash) {
    return { el: to.hash, behavior: 'smooth' }
  }
  if (from.matched.length > 0 && to.path === from.path) {
    return false
  }
  return { top: 0, left: 0 }
}

/** 检测系统是否开启减少动态偏好 */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** 再次点击当前已激活的完整路由链接（不含 #hash）时，平滑返回页面顶部 */
export function scrollPageTopIfSamePath(targetFullPath: string, currentFullPath: string, hasHash = false): void {
  if (hasHash || targetFullPath !== currentFullPath || typeof window === 'undefined') {
    return
  }
  const scrollTop = window.scrollY || document.documentElement.scrollTop || 0
  if (scrollTop > 0) {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
}
