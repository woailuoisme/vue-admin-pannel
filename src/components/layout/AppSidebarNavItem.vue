<script setup lang="ts">
import { computed } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronRight } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import { tryUseRoute, tryUseRouter } from '@/router/navigation'
import { scrollPageTopIfSamePath } from '@/router/scroll'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { cn } from 'cn'
import { useSidebarNav } from './nav-context'
import { flattenNavLeafItems, type ResolvedNavItem } from './navigation'

const { item, nested = false } = defineProps<{
  item: ResolvedNavItem
  /** 作为子菜单项渲染时使用 SidebarMenuSubItem，保证 ul/li 层级语义正确 */
  nested?: boolean
}>()

const { isRouteActive, isItemActive, isNodeOpen, setNodeOpen } = useSidebarNav()
const { state, isMobile, setOpenMobile } = useSidebar()
const route = tryUseRoute()
const router = tryUseRouter()
const [DefineLeafLink, ReuseLeafLink] = createReusableTemplate<{ leaf: ResolvedNavItem }>()

function handleLeafClick(to?: string) {
  if (!to || !router || !route) return
  const resolved = router.resolve(to)
  scrollPageTopIfSamePath(resolved.fullPath, route.fullPath, Boolean(resolved.hash))
  if (isMobile.value && resolved.fullPath === route.fullPath) {
    setOpenMobile(false)
  }
}

const hasChildren = computed(() => item.children.length > 0)
const isCollapsedRail = computed(() => state.value === 'collapsed' && !isMobile.value)
const active = computed(() => isItemActive(item))
const open = computed(() => isNodeOpen(item))
const railSubItems = computed(() => flattenNavLeafItems([{ key: item.id, label: item.title, items: item.children }]))

/** 选中态：叶子节点用主色实心，父节点用主色浅底，层级区分更明显 */
const activeLeafClass =
  'data-active:bg-sidebar-primary! data-active:text-sidebar-primary-foreground! data-active:font-medium! data-active:shadow-xs data-active:[&>svg]:text-sidebar-primary-foreground!'
const activeParentClass = 'data-active:bg-sidebar-primary/10! data-active:text-sidebar-primary!'
</script>

<template>
  <DefineLeafLink v-slot="{ leaf }">
    <RouterLink v-if="leaf.to" :to="leaf.to" @click="handleLeafClick(leaf.to)">
      <component :is="leaf.icon" v-if="leaf.icon" />
      <span class="flex-1 truncate">{{ leaf.title }}</span>
      <Badge
        v-if="leaf.badge !== undefined"
        variant="secondary"
        class="ml-auto h-5 px-1.5 text-xs tabular-nums group-data-[collapsible=icon]:hidden"
      >
        {{ leaf.badge }}
      </Badge>
    </RouterLink>
  </DefineLeafLink>

  <!-- 叶子节点：直接路由链接 -->
  <SidebarMenuItem v-if="!hasChildren && item.to">
    <SidebarMenuButton
      as-child
      :is-active="isRouteActive(item.to, item.matchPaths)"
      :tooltip="item.title"
      :class="activeLeafClass"
    >
      <ReuseLeafLink :leaf="item" />
    </SidebarMenuButton>
  </SidebarMenuItem>

  <!-- 窄条 Icon 模式下的父节点：右侧弹出子菜单（不传 tooltip 避免 DropdownMenuTrigger as-child 嵌套冲突） -->
  <SidebarMenuItem v-else-if="hasChildren && isCollapsedRail">
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <SidebarMenuButton
          :is-active="active"
          :aria-label="item.title"
          :data-nav-node="item.id"
          :class="activeParentClass"
        >
          <component :is="item.icon" v-if="item.icon" />
          <span class="flex-1 truncate">{{ item.title }}</span>
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start" class="min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel class="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{{ item.title }}</span>
            <Badge v-if="item.badge !== undefined" variant="secondary" class="h-4 px-1 text-xs">
              {{ item.badge }}
            </Badge>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem v-for="leaf in railSubItems" :key="leaf.id ?? leaf.to" as-child>
            <RouterLink
              :to="leaf.to"
              :class="
                cn(
                  isRouteActive(leaf.to, leaf.matchPaths) &&
                    'bg-sidebar-primary font-medium text-sidebar-primary-foreground',
                )
              "
              @click="handleLeafClick(leaf.to)"
            >
              <component :is="leaf.icon" class="shrink-0" />
              <span class="flex-1 truncate">{{ leaf.title }}</span>
            </RouterLink>
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  </SidebarMenuItem>

  <!-- 展开模式下的可折叠树形父节点 -->
  <Collapsible v-else-if="hasChildren" as-child :open="open" @update:open="setNodeOpen(item.id, Boolean($event))">
    <component :is="nested ? SidebarMenuSubItem : SidebarMenuItem">
      <CollapsibleTrigger as-child>
        <SidebarMenuButton :is-active="active" :data-nav-node="item.id" :class="activeParentClass">
          <component :is="item.icon" v-if="item.icon" />
          <span class="flex-1 truncate">{{ item.title }}</span>
          <Badge
            v-if="item.badge !== undefined"
            variant="secondary"
            class="h-5 px-1.5 text-xs tabular-nums group-data-[collapsible=icon]:hidden"
          >
            {{ item.badge }}
          </Badge>
          <ChevronRight
            :class="cn('ml-auto shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-90')"
          />
        </SidebarMenuButton>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <SidebarMenuSub>
          <template v-for="child in item.children" :key="child.id">
            <SidebarMenuSubItem v-if="child.children.length === 0 && child.to">
              <SidebarMenuSubButton
                as-child
                :is-active="isRouteActive(child.to, child.matchPaths)"
                :class="activeLeafClass"
              >
                <ReuseLeafLink :leaf="child" />
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>

            <AppSidebarNavItem v-else :item="child" nested />
          </template>
        </SidebarMenuSub>
      </CollapsibleContent>
    </component>
  </Collapsible>
</template>
