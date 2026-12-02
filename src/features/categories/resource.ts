import { computed } from 'vue'
import { CheckCircle2, FolderTree, PowerOff } from '@lucide/vue'
import { z } from 'zod'
import { Grid, NumberInput, SelectField, TextareaInput, TextInput, ToggleField } from '@/components/form'
import {
  defineResource,
  resourceBulkDeleteAction,
  resourceBulkPatchAction,
  resourceCreateEmptyState,
  resourceDeleteAction,
  resourceEditAction,
  resourceKeys,
  useResourceSelect,
} from '@/components/resource'
import {
  ActionsColumn,
  DateTimeColumn,
  IndexColumn,
  NumberColumn,
  TableTab,
  TernaryFilter,
  TextColumn,
  TextInputColumn,
  ToggleColumn,
} from '@/components/table'
import { overviewKeys } from '@/features/overview/keys'
import { zMsg } from '@/lib/validation'
import { i18n } from '@/locales'

export interface CategoryItem {
  id: string
  name: string
  slug: string
  parentId: string | null
  parentName: string | null
  description: string | null
  sortOrder: number
  isActive: boolean
  productCount: number
  createdAt: string
  updatedAt: string
}

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, zMsg('validation.categoryNameRequired')).max(60, zMsg('validation.maxChars60')),
  slug: z
    .string()
    .trim()
    .min(1, zMsg('validation.slugRequired'))
    .regex(/^[a-z0-9-]+$/, zMsg('validation.slugFormat')),
  parentId: z.string().nullable(),
  description: z.string().max(240, zMsg('validation.maxChars240')),
  sortOrder: z
    .number()
    .int(zMsg('validation.sortInt'))
    .min(0, zMsg('validation.sortNonNegative'))
    .max(9999, zMsg('validation.sortMax9999')),
  isActive: z.boolean(),
})

export type CategoryFormValues = z.infer<typeof categoryFormSchema>

export interface CategoryPayload {
  name: string
  slug: string
  parentId: string | null
  description: string | null
  sortOrder: number
  isActive: boolean
}

const NO_PARENT_VALUE = '__none__'

function toCategoryPayload(values: CategoryFormValues): CategoryPayload {
  return {
    name: values.name.trim(),
    slug: values.slug.trim(),
    parentId: !values.parentId || values.parentId === NO_PARENT_VALUE ? null : values.parentId,
    description: values.description.trim() || null,
    sortOrder: Number(values.sortOrder),
    isActive: values.isActive,
  }
}

export const categoriesResource = defineResource<
  CategoryItem,
  CategoryItem,
  CategoryPayload,
  Partial<CategoryPayload>,
  CategoryFormValues,
  { parentOptions: ReturnType<typeof useResourceSelect<CategoryItem>> }
>({
  name: 'categories',
  i18nPrefix: 'categories',
  invalidateKeys: [resourceKeys.all('products'), overviewKeys.all],
  meta: {
    icon: FolderTree,
  },
  deleteConfirm: {
    title: () => i18n.global.t('categories.deleteTitle'),
    description: (item) => i18n.global.t('categories.deleteDesc', { name: item.name }),
  },
  setup(ctx) {
    return {
      parentOptions: useResourceSelect<CategoryItem>({
        resource: 'categories',
        enabled: ctx?.formActive,
      }),
    }
  },
  table: {
    initialSort: [{ id: 'sortOrder', desc: false }],
    defaultColumnOrder: ['name', 'parentName', 'productCount', 'sortOrder', 'isActive', 'updatedAt'],
    filtersLayout: 'above-content',
    columns: ({ t, helpers }) => [
      IndexColumn.make<CategoryItem>(),
      TextColumn.make<CategoryItem, string>('name')
        .label(() => t('categories.columns.name'))
        .sortable()
        .minSize(180)
        .copyable({ format: (row) => row.slug, mode: 'hover' })
        .description((row) => row.slug),
      TextColumn.make<CategoryItem, string | null>('parentName')
        .label(() => t('categories.columns.parentName'))
        .badge({ variant: 'outline' })
        .placeholder(t('categories.rootLevel')),
      NumberColumn.make<CategoryItem>('productCount')
        .label(() => t('categories.columns.productCount'))
        .sortable()
        .format((val) => t('categories.productUnit', { count: val }))
        .summary(['sum']),
      TextInputColumn.make<CategoryItem, number>('sortOrder')
        .label(() => t('categories.columns.sortOrder'))
        .sortable()
        .inputType('number')
        .min(0)
        .max(9999)
        .disabled((row) => !helpers.can('edit', row))
        .validate((val) => {
          if (!/^\d+$/.test(val)) return t('table.editable.mustBeNonNegativeInt')
          return Number(val) > 9999 ? t('validation.sortMax9999') : null
        })
        .onUpdate(async (item, next) => {
          await helpers.optimisticPatch({
            id: item.id,
            data: { sortOrder: Number(next) },
            successMessage: t('categories.messages.updated'),
          })
        }),
      ToggleColumn.make<CategoryItem>('isActive')
        .label(() => t('categories.columns.isActive'))
        .disabled((row) => !helpers.can('edit', row))
        .onUpdate(async (item, next) => {
          await helpers.optimisticPatch({
            id: item.id,
            data: { isActive: next },
            successMessage: t('categories.messages.updated'),
            undoData: { isActive: item.isActive },
          })
        }),
      DateTimeColumn.make<CategoryItem>('updatedAt')
        .label(() => t('categories.columns.updatedAt'))
        .sortable()
        .since(),
      ActionsColumn.make<CategoryItem>(() => t('categories.columns.actions')).actions([
        resourceEditAction(helpers),
        resourceDeleteAction(helpers),
      ]),
    ],
    tabs: ({ t }) => [
      TableTab.make('all').label(() => t('categories.tabs.all')),
      TableTab.make('active')
        .label(() => t('categories.tabs.active'))
        .filter('isActive', 'true'),
      TableTab.make('inactive')
        .label(() => t('categories.tabs.inactive'))
        .filter('isActive', 'false'),
    ],
    filters: ({ t }) => [
      TernaryFilter.make('isActive')
        .label(() => t('categories.facets.isActive'))
        .trueLabel(() => t('categories.facets.active'))
        .falseLabel(() => t('categories.facets.inactive')),
      TernaryFilter.make('parentId')
        .label(() => t('categories.facets.parentId'))
        .nullable()
        .trueLabel(() => t('categories.facets.childOnly'))
        .falseLabel(() => t('categories.facets.rootOnly')),
    ],
    emptyState: ({ t, helpers }) => resourceCreateEmptyState(helpers, t('categories.createBtn')),
    bulkActions: ({ t, helpers }) => [
      resourceBulkPatchAction('enable', helpers, {
        label: () => t('categories.bulk.enable'),
        icon: CheckCircle2,
        patch: { isActive: true },
      }),
      resourceBulkPatchAction('disable', helpers, {
        label: () => t('categories.bulk.disable'),
        icon: PowerOff,
        patch: { isActive: false },
      }),
      resourceBulkDeleteAction(helpers, () => t('categories.bulk.delete')),
    ],
  },
  form: {
    validationSchema: categoryFormSchema,
    createTitle: () => i18n.global.t('categories.form.createTitle'),
    editTitle: (editing) => i18n.global.t('categories.form.editTitle', { name: editing.name }),
    description: () => i18n.global.t('categories.form.description'),
    toFormValues: (editing) => ({
      name: editing?.name ?? '',
      slug: editing?.slug ?? '',
      parentId: editing?.parentId ?? NO_PARENT_VALUE,
      description: editing?.description ?? '',
      sortOrder: editing?.sortOrder ?? 10,
      isActive: editing?.isActive ?? true,
    }),
    toCreatePayload: (values) => toCategoryPayload(values),
    toUpdatePayload: (values) => toCategoryPayload(values),
    schema: (editing, { t, deps }) => {
      const availableParents = computed(() => deps.parentOptions.items.value.filter((c) => c.id !== editing?.id))
      return [
        Grid.make<CategoryFormValues>(2).schema([
          TextInput.make<CategoryFormValues>('name')
            .label(() => t('categories.form.nameLabel'))
            .placeholder(() => t('categories.form.namePlaceholder'))
            .required(),
          TextInput.make<CategoryFormValues>('slug')
            .label(() => t('categories.form.slugLabel'))
            .placeholder(() => t('categories.form.slugPlaceholder'))
            .hint(() => t('categories.form.slugHint'))
            .required(),
          SelectField.make<CategoryFormValues, string | null>('parentId')
            .label(() => t('categories.form.parentLabel'))
            .options(() => [
              { label: t('categories.form.rootOption'), value: NO_PARENT_VALUE },
              ...availableParents.value.map((cat) => ({
                label: cat.name,
                value: cat.id,
              })),
            ]),
          NumberInput.make<CategoryFormValues>('sortOrder')
            .label(() => t('categories.form.sortLabel'))
            .min(0)
            .max(9999)
            .step(1),
          TextareaInput.make<CategoryFormValues>('description')
            .label(() => t('categories.form.descLabel'))
            .placeholder(() => t('categories.form.descPlaceholder'))
            .rows(3)
            .columnSpan('full'),
          ToggleField.make<CategoryFormValues>('isActive')
            .label(() => t('categories.form.activeLabel'))
            .description(() => t('categories.form.activeHint'))
            .columnSpan('full'),
        ]),
      ]
    },
  },
})
