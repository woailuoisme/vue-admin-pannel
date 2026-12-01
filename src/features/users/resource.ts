import { Ban, ShieldAlert, ShieldCheck, Users } from '@lucide/vue'
import { z } from 'zod'
import { Action } from '@/components/action'
import { Grid, SelectField, TextInput, ToggleField } from '@/components/form'
import {
  defineResource,
  resourceBulkDeleteAction,
  resourceBulkPatchAction,
  resourceDeleteAction,
  resourceEditAction,
} from '@/components/resource'
import {
  ActionsColumn,
  CheckboxColumn,
  DateTimeColumn,
  SelectFilter,
  StatusColumn,
  TableTab,
  TernaryFilter,
  TextColumn,
} from '@/components/table'
import { overviewKeys } from '@/features/overview/keys'
import type { AuthUser, UserRole, UserStatus } from '@/lib/api-types'
import { defineEnumCatalog } from '@/lib/enum-catalog'
import { createEmailSchema, createUserNameSchema } from '@/lib/validation'
import { i18n } from '@/locales'

export type UserItem = AuthUser

const USER_ROLE_CATALOG = defineEnumCatalog<UserRole>([
  { value: 'admin', label: () => i18n.global.t('users.role.admin'), variant: 'default' },
  { value: 'viewer', label: () => i18n.global.t('users.role.viewer'), variant: 'secondary' },
])

const USER_STATUS_CATALOG = defineEnumCatalog<UserStatus>([
  {
    value: 'active',
    label: () => i18n.global.t('users.status.active'),
    variant: 'outline',
    dot: 'success',
  },
  {
    value: 'banned',
    label: () => i18n.global.t('users.status.banned'),
    variant: 'destructive',
    dot: 'danger',
  },
])

export const userFormSchema = z.object({
  name: createUserNameSchema(1, 'validation.userNameRequired'),
  email: createEmailSchema(),
  role: z.enum(['admin', 'viewer']),
  status: z.enum(['active', 'banned']),
  emailVerified: z.boolean(),
})

export type UserFormValues = z.infer<typeof userFormSchema>

export interface UserPayload {
  name: string
  email: string
  role: UserRole
  status: UserStatus
  emailVerified: boolean
}

function toUserPayload(values: UserFormValues): UserPayload {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    role: values.role,
    status: values.status,
    emailVerified: values.emailVerified,
  }
}

export const usersResource = defineResource<
  UserItem,
  UserItem,
  UserPayload,
  Partial<UserPayload>,
  UserFormValues
>({
  name: 'users',
  i18nPrefix: 'users',
  invalidateKeys: [overviewKeys.all],
  meta: {
    icon: Users,
  },
  deleteConfirm: {
    title: () => i18n.global.t('users.deleteTitle'),
    description: (item) => i18n.global.t('users.deleteDesc', { name: item.name }),
  },
  globalSearch: {
    groupLabel: () => i18n.global.t('nav.commandUsersGroup'),
    getTitle: (item) => item.name,
    getSubtitle: (item) => item.email,
    getTo: (item) => `/users?search=${encodeURIComponent(item.email)}`,
  },
  table: {
    initialSort: [{ id: 'createdAt', desc: true }],
    defaultStriped: true,
    defaultColumnOrder: ['name', 'role', 'status', 'emailVerified', 'lastLoginAt'],
    columns: ({ t, helpers }) => [
      TextColumn.make<UserItem, string>('name')
        .label(() => t('users.columns.name'))
        .minSize(200)
        .leading({
          circular: true,
          fallback: (val) =>
            String(val ?? '')
              .slice(0, 1)
              .toUpperCase(),
        })
        .copyable({ format: (row) => row.email, mode: 'hover' })
        .description((row) => row.email),
      StatusColumn.make<UserItem, UserItem['role']>('role')
        .label(() => t('users.columns.role'))
        .options(USER_ROLE_CATALOG.toColumnOptions()),
      StatusColumn.make<UserItem, UserItem['status']>('status')
        .label(() => t('users.columns.status'))
        .options(USER_STATUS_CATALOG.toColumnOptions()),
      CheckboxColumn.make<UserItem>('emailVerified')
        .label(() => t('users.columns.emailVerified'))
        .disabled((row) => !helpers.can('edit', row))
        .ariaLabel((row) => `${row.name} - ${t('users.columns.emailVerified')}`)
        .tooltip((row) =>
          row.emailVerified ? t('users.verified.true') : t('users.verified.false'),
        )
        .onUpdate(async (item, next) => {
          await helpers.optimisticPatch({
            id: item.id,
            data: { emailVerified: next },
          })
        }),
      DateTimeColumn.make<UserItem>('lastLoginAt')
        .label(() => t('users.columns.lastLoginAt'))
        .sortable()
        .since()
        .placeholder(t('table.ternary.blank')),
      ActionsColumn.make<UserItem>(() => t('users.columns.actions')).actions([
        resourceEditAction(helpers),
        Action.make<UserItem>('toggleBan')
          .label((item) =>
            item.status === 'active' ? t('users.banAction') : t('users.unbanAction'),
          )
          .icon(Ban)
          .grouped()
          .visible((row) => helpers.can('edit', row))
          .handler((item) => {
            const prevStatus = item.status
            const nextStatus = prevStatus === 'active' ? 'banned' : 'active'
            void helpers
              .optimisticPatch({
                id: item.id,
                data: { status: nextStatus },
                successMessage: t('users.messages.updated'),
                undoData: { status: prevStatus },
              })
              .catch(() => {})
          }),
        resourceDeleteAction(helpers),
      ]),
    ],
    tabs: ({ t }) => [
      TableTab.make('all').label(() => t('users.tabs.all')),
      TableTab.make('admin')
        .label(() => t('users.tabs.admin'))
        .filter('role', 'admin'),
      TableTab.make('viewer')
        .label(() => t('users.tabs.viewer'))
        .filter('role', 'viewer'),
      TableTab.make('banned')
        .label(() => t('users.tabs.banned'))
        .filter('status', 'banned'),
    ],
    filters: ({ t }) => [
      SelectFilter.make('role')
        .label(() => t('users.facets.role'))
        .options(USER_ROLE_CATALOG.toLazyFilterOptions()),
      SelectFilter.make('status')
        .label(() => t('users.facets.status'))
        .options(USER_STATUS_CATALOG.toLazyFilterOptions()),
      TernaryFilter.make('emailVerified')
        .label(() => t('users.facets.emailVerified'))
        .trueLabel(() => t('users.verified.true'))
        .falseLabel(() => t('users.verified.false')),
      TernaryFilter.make('lastLoginAt')
        .label(() => t('users.columns.lastLoginAt'))
        .nullable(),
    ],
    bulkActions: ({ t, helpers }) => [
      resourceBulkPatchAction('activate', helpers, {
        label: () => t('users.bulk.activate'),
        icon: ShieldCheck,
        patch: { status: 'active' },
      }),
      resourceBulkPatchAction('ban', helpers, {
        label: () => t('users.bulk.ban'),
        icon: ShieldAlert,
        patch: { status: 'banned' },
        requiresConfirmation: true,
      }),
      resourceBulkDeleteAction(helpers, () => t('users.bulk.delete')),
    ],
  },
  form: {
    validationSchema: userFormSchema,
    createTitle: () => i18n.global.t('users.form.createTitle'),
    editTitle: (editing) => i18n.global.t('users.form.editTitle', { name: editing.name }),
    description: () => i18n.global.t('users.form.description'),
    createSubmitLabel: () => i18n.global.t('users.form.createSubmit'),
    updateSubmitLabel: () => i18n.global.t('users.form.updateSubmit'),
    toFormValues: (editing) => ({
      name: editing?.name ?? '',
      email: editing?.email ?? '',
      role: editing?.role ?? 'viewer',
      status: editing?.status ?? 'active',
      emailVerified: editing?.emailVerified ?? true,
    }),
    toCreatePayload: (values) => toUserPayload(values),
    toUpdatePayload: (values) => toUserPayload(values),
    schema: (_editing, { t }) => [
      Grid.make<UserFormValues>(2).schema([
        TextInput.make<UserFormValues>('name')
          .label(() => t('users.form.nameLabel'))
          .placeholder(() => t('users.form.namePlaceholder'))
          .required(),
        TextInput.make<UserFormValues>('email')
          .email()
          .label(() => t('users.form.emailLabel'))
          .placeholder(() => t('users.form.emailPlaceholder'))
          .required(),
        SelectField.make<UserFormValues, UserRole>('role')
          .label(() => t('users.form.roleLabel'))
          .options(() => USER_ROLE_CATALOG.toOptions()),
        SelectField.make<UserFormValues, UserStatus>('status')
          .label(() => t('users.form.statusLabel'))
          .options(() => USER_STATUS_CATALOG.toOptions()),
        ToggleField.make<UserFormValues>('emailVerified')
          .label(() => t('users.form.emailVerifiedLabel'))
          .description(() => t('users.form.emailVerifiedHint'))
          .columnSpan('full'),
      ]),
    ],
  },
})
