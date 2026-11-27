# AGENTS.md

Vue 3 + TypeScript admin architecture (`Vite`, `Tailwind v4`, `shadcn-vue`, `TanStack Query/Table/Form/Pacer`, `Pinia`, `Vue Router`, `vue-i18n`, `MSW`).

## Architecture Map

- `src/components/ui/` — **READ-ONLY** `shadcn-vue` primitives (zero edits or additions).
- `src/style.css` — **READ-ONLY** Tailwind v4 theme tokens & base layer (zero edits).
- `src/components/resource/` — Generic Refine + Filament + TanStack CRUD engine (`DataProvider`, `AccessControlProvider`, `resourceKeys`, list/form/show shells).
- `src/components/layout/` — App shell modules (sidebar, topbar, command palette, navigation composable).
- `src/components/notification/` — Dual-channel toast & inbox engine (`notify`, `useNotificationCenter`).
- `src/components/` — Domain-agnostic building blocks (`table`, `form`, `infolist`, `action`, `widget`, `feedback`, etc.).
- `src/features/<domain>/` — Declarative `resource.ts` and domain-specific views.
- `src/pages/` — Thin file-based route shells (~10 lines each) delegating to resource or feature views.
- `src/layouts/` — Route layouts only (`vite-plugin-vue-layouts-next` auto-registers every `.vue` file here).
- `src/resources.ts` — Central resource registry installed in `src/main.ts`.
- `src/locales/` — i18n catalogs; `src/mocks/` — MSW handlers & seed DB matching `api.md`.

<important if="running build, format, lint, type-check, or test commands">

Run from repo root (never `cd`), prefixed with `rtk`:

- `rtk bun run dev` — Vite dev server
- `rtk bun run format` — `oxfmt src/`
- `rtk bun run lint` — `oxlint` (0 warnings / 0 errors required)
- `rtk bun run type-check` — `vue-tsc --build`
- `rtk bun run test:unit --run` — Vitest single run
- `rtk bun run build-only` — Production Vite build

Verification gate before finishing any code change:

```bash
rtk bun run format && rtk bun run lint && rtk bun run type-check && rtk bun run test:unit --run && rtk bun run build-only
```

</important>

<important if="building UI, styling, or forms">

Read `.agents/skills/shadcn-vue/SKILL.md` first.

- Compose existing `src/components/ui/` primitives; never edit or add files in `src/components/ui/` or `src/style.css`.
- Style with semantic Tailwind v4 tokens (`bg-background`, `bg-card`, `bg-accent`, `text-foreground`, `text-muted-foreground`, `border`, `bg-primary`, `bg-destructive`, `gap-*`, `size-*`, `data-icon="inline-start"`) and `cn()`; avoid raw palette colors and `space-x-*`/`space-y-*`.
- Bind Reka UI v2 `Switch` and `Checkbox` with `:model-value` and `@update:model-value`.
- Use `SchemaForm` + `useFormSchema` with static Zod schemas and lazy `{ error: () => i18n.global.t(...) }` so locale switching updates errors.

</important>

<important if="adding or modifying features, resources, routes, layouts, or notifications">

- Keep schemas, table/form/show configs, and domain UI in `src/features/<domain>/`; register resources in `src/resources.ts` with no duplicate CRUD wrappers or modal shells.
- Keep `src/pages/` thin; reuse `resourceKeys` for query keys; register non-sidebar pages via `extraRoutes` in `src/navigation.ts`.
- Place layout sub-components in `src/components/layout/`, never in `src/layouts/`.
- Dispatch all toasts and inbox alerts via `@/components/notification`; never import `vue-sonner` directly outside it.

</important>

<important if="writing Vue components, composables, Pinia stores, or Router guards">

Read the matching skill under `.agents/skills/`: `vue-best-practices`, `create-adaptable-composable`, `vue-pinia-best-practices`, `vue-router-best-practices`, or `vue-debug-guides` (plus `vue-jsx-best-practices` / `vue-options-api-best-practices` only if used).

- Default to `<script setup lang="ts">`, `shallowRef` for primitives/handles, and `import type` for type-only imports.

</important>

<important if="editing API contracts, MSW mocks, locales, or Vitest tests">

- Follow `api.md` for REST conventions (`{ items, meta }`, `422 VALIDATION_FAILED`, `204` empty body, UTC ISO `Z` timestamps, integer minor currency units).
- Keep all locale files in `src/locales/` at exact 1:1 key parity; escape literal `@` as `{'@'}`.
- For tests, read `.agents/skills/vue-testing-best-practices/SKILL.md`: specify explicit generics on `vi.fn<(...)>()`, and activate Reka UI `TabsTrigger` in jsdom with `new MouseEvent('mousedown', { bubbles: true, button: 0 })`.

</important>
