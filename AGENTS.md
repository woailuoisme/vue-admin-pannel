# Repository Guidelines (`vue-admin`)

## 1. Strictly Read-Only UI & CSS Boundary (Zero Additions)

- **Read-Only Directories & Files**:
  - `src/components/ui/` — **STRICTLY READ-ONLY, ZERO NEW FILES OR EDITS.**
  - `src/style.css` — **STRICTLY READ-ONLY, ZERO EDITS OR NEW GLOBAL CSS RULES.**
- **UI & Styling Reuse Policy**:
  - Always prioritize composing existing primitives from `src/components/ui/` (`Button`, `Card`, `Dialog`, `Sheet`, `Alert`, `AlertDialog`, `Badge`, `Skeleton`, `Spinner`, `Empty`, `Separator`, `Table`, `Field`/`FieldGroup`, `Command`, `Sidebar`, `Breadcrumb`, etc.) rather than writing custom markup or duplicate UI wrappers.
  - Always use the semantic Tailwind v4 tokens and utility classes provided via `src/style.css` (`bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border`, `bg-primary`, `bg-destructive`, `gap-*`, `size-*`, `truncate`, `data-icon="inline-start"`).
  - Never introduce raw palette colors (`bg-blue-500`, `text-emerald-600`, etc.), `space-x-*` / `space-y-*`, or manual `dark:` color overrides where semantic tokens already exist.

## 2. Project Skills Registry (`.agents/skills/`)

Always read and follow the matching skill under `.agents/skills/` before implementing or reviewing code in its area:

- **Vue Core & Reactivity**: `.agents/skills/vue-best-practices/SKILL.md` (including `references/reactivity.md`, `references/sfc.md`, `references/component-data-flow.md`, `references/composables.md`)
- **shadcn-vue & Tailwind v4 UI**: `.agents/skills/shadcn-vue/SKILL.md` (including `rules/styling.md`, `rules/forms.md`, `rules/composition.md`, `rules/icons.md`)
- **Composable Design**: `.agents/skills/create-adaptable-composable/SKILL.md`
- **Pinia State Management**: `.agents/skills/vue-pinia-best-practices/SKILL.md`
- **Vue Router**: `.agents/skills/vue-router-best-practices/SKILL.md`
- **Vitest / Vue Test Utils**: `.agents/skills/vue-testing-best-practices/SKILL.md`
- **Debugging**: `.agents/skills/vue-debug-guides/SKILL.md`
- **Vue JSX** (if JSX is used): `.agents/skills/vue-jsx-best-practices/SKILL.md`
- **Options API** (only for legacy Options API; project default is Composition API `<script setup lang="ts">`): `.agents/skills/vue-options-api-best-practices/SKILL.md`

## 3. Architecture & Coding Conventions

- **Refine + Filament 5 + TanStack Pattern**:
  - `src/components/resource/`: Generic Resource engine (`DataProvider`, `AccessControlProvider`, `ResourceRegistry` plugin, `resourceKeys`, TanStack Query/Pacer composables, and declarative `ResourceListPage` / `ResourceFormModal` / `ResourceShowView` / `ResourcePreviewSheet` / `ResourceShowPage` shells).
  - `src/components/table/`, `src/components/form/`, `src/components/infolist/`, `src/components/action/`, `src/components/widget/`, `src/components/map/`, `src/components/feedback/`: Domain-agnostic building blocks.
  - `src/features/<domain>/`: Concise declarative `resource.ts` (schema, types, table/form/show/globalSearch config) plus only genuinely unique domain UI components. No duplicate CRUD API wrappers or generic dialog/sheet shells.
  - `src/pages/`: Thin route shells delegating directly to Resource / Feature views.

- **TypeScript & Lint Discipline**:
  - Use `<script setup lang="ts">`, `shallowRef` for primitives and opaque handles, `import type` for type-only imports, and explicit generic type parameters on `vi.fn<...>()`.
  - Keep `src/locales/zh-CN.ts` and `src/locales/en-US.ts` keys in exact parity.

- **Verification Gate** (always run with `rtk`, never use `cd`):

  ```bash
  rtk bun run format && rtk bun run lint && rtk bun run type-check && rtk bun run test:unit --run && rtk bun run build-only
  ```
