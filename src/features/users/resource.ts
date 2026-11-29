import { Ban, Pencil, ShieldAlert, ShieldCheck, Trash2, Users } from '@lucide/vue'
import { z } from 'zod'
import { Action } from '@/components/action'
import { Grid, SelectField, TextInput, ToggleField } from '@/components/form'
import { defineResource } from '@/components/resource'
import {
  ActionsColumn,
  CheckboxColumn,
  DateTimeColumn,
  SelectFilter,
  SelectionColumn,
  StatusColumn,
  TableTab,
  TernaryFilter,
  TextColumn,
} from '@/components/table'
import type { AuthUser, UserRole, UserStatus } from '@/lib/api-types'
import { i18n } from '@/locales'

export type UserItem = AuthUser

export const userFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => i18n.global.t('validation.userNameRequired') })
    .max(60),
  email: z.email({ error: () => i18n.global.t('validation.emailInvalid') }),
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
  invalidateKeys: [['overview']],
  meta: {
    groupKey: 'system',
    group: () => i18n.global.t('nav.system'),
    groupOrder: 30,
    order: 10,
    icon: Users,
    label: () => i18n.global.t('nav.users'),
    title: () => i18n.global.t('users.title'),
    description: () => i18n.global.t('users.description'),
    searchPlaceholder: () => i18n.global.t('users.searchPlaceholder'),
    createLabel: () => i18n.global.t('users.createBtn'),
  },
  messages: {
    created: () => i18n.global.t('users.messages.created'),
    updated: () => i18n.global.t('users.messages.updated'),
    deleted: () => i18n.global.t('users.messages.deleted'),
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
      SelectionColumn.make<UserItem>()
        .selectAllLabel(() => t('table.selectAll'))
        .selectRowLabel(() => t('table.selectRow')),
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
        .options({
          admin: { label: () => t('users.role.admin'), variant: 'default' },
          viewer: { label: () => t('users.role.viewer'), variant: 'secondary' },
        }),
      StatusColumn.make<UserItem, UserItem['status']>('status')
        .label(() => t('users.columns.status'))
        .options({
          active: { label: () => t('users.status.active'), variant: 'outline', dot: 'success' },
          banned: { label: () => t('users.status.banned'), variant: 'destructive', dot: 'danger' },
        }),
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
        Action.make<UserItem>('edit')
          .label(() => t('actions.edit'))
          .icon(Pencil)
          .visible((row) => helpers.can('edit', row))
          .handler((item) => helpers.openEdit(item)),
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
        Action.make<UserItem>('delete')
          .label(() => t('actions.delete'))
          .icon(Trash2)
          .grouped()
          .variant('destructive')
          .visible((row) => helpers.can('delete', row))
          .handler((item) => helpers.confirmDelete(item)),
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
        .options([
          { label: () => t('users.role.admin'), value: 'admin' },
          { label: () => t('users.role.viewer'), value: 'viewer' },
        ]),
      SelectFilter.make('status')
        .label(() => t('users.facets.status'))
        .options([
          { label: () => t('users.status.active'), value: 'active' },
          { label: () => t('users.status.banned'), value: 'banned' },
        ]),
      TernaryFilter.make('emailVerified')
        .label(() => t('users.facets.emailVerified'))
        .trueLabel(() => t('users.verified.true'))
        .falseLabel(() => t('users.verified.false')),
      TernaryFilter.make('lastLoginAt')
        .label(() => t('users.columns.lastLoginAt'))
        .nullable(),
    ],
    bulkActions: ({ t, helpers }) => [
      Action.make<readonly string[]>('activate')
        .label(() => t('users.bulk.activate'))
        .icon(ShieldCheck)
        .handler(async (ids) => {
          await helpers.runBulk('activate', ids, (id) =>
            helpers.dataProvider.update('users', id, { status: 'active' }),
          )
        }),
      Action.make<readonly string[]>('ban')
        .label(() => t('users.bulk.ban'))
        .icon(ShieldAlert)
        .requiresConfirmation()
        .handler(async (ids) => {
          await helpers.runBulk('ban', ids, (id) =>
            helpers.dataProvider.update('users', id, { status: 'banned' }),
          )
        }),
      Action.make<readonly string[]>('delete')
        .label(() => t('users.bulk.delete'))
        .icon(Trash2)
        .variant('destructive')
        .requiresConfirmation()
        .handler(async (ids) => {
          await helpers.runBulk('delete', ids, (id) => helpers.dataProvider.deleteOne('users', id))
        }),
    ],
  },
  form: {
    presentation: 'dialog',
    size: 'lg',
    scrollable: 'body',
    responsive: 'drawer',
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
          .options(() => [
            { label: t('users.role.admin'), value: 'admin' },
            { label: t('users.role.viewer'), value: 'viewer' },
          ]),
        SelectField.make<UserFormValues, UserStatus>('status')
          .label(() => t('users.form.statusLabel'))
          .options(() => [
            { label: t('users.status.active'), value: 'active' },
            { label: t('users.status.banned'), value: 'banned' },
          ]),
        ToggleField.make<UserFormValues>('emailVerified')
          .label(() => t('users.form.emailVerifiedLabel'))
          .description(() => t('users.form.emailVerifiedHint'))
          .columnSpan('full'),
      ]),
    ],
  },
})
