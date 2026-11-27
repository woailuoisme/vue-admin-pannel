import { Ban, Pencil, ShieldAlert, ShieldCheck, Trash2, Users } from '@lucide/vue'
import { z } from 'zod'
import { formGrid, selectField, textInput, toggle } from '@/components/form'
import { defineResource } from '@/components/resource'
import {
  actionsColumn,
  checkboxColumn,
  dateTimeColumn,
  selectionColumn,
  statusColumn,
  textColumn,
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
      selectionColumn<UserItem>(
        () => t('table.selectAll'),
        () => t('table.selectRow'),
      ),
      textColumn<UserItem, string>({
        accessorKey: 'name',
        header: () => t('users.columns.name'),
        minSize: 200,
        leading: {
          circular: true,
          fallback: (val) =>
            String(val ?? '')
              .slice(0, 1)
              .toUpperCase(),
        },
        copyable: { format: (row) => row.email, mode: 'hover' },
        description: (row) => row.email,
      }),
      statusColumn<UserItem, UserItem['role']>({
        accessorKey: 'role',
        header: () => t('users.columns.role'),
        options: {
          admin: { label: () => t('users.role.admin'), variant: 'default' },
          viewer: { label: () => t('users.role.viewer'), variant: 'secondary' },
        },
      }),
      statusColumn<UserItem, UserItem['status']>({
        accessorKey: 'status',
        header: () => t('users.columns.status'),
        options: {
          active: { label: () => t('users.status.active'), variant: 'outline', dot: 'success' },
          banned: { label: () => t('users.status.banned'), variant: 'destructive', dot: 'danger' },
        },
      }),
      checkboxColumn<UserItem, boolean>({
        accessorKey: 'emailVerified',
        header: () => t('users.columns.emailVerified'),
        disabled: (row) => !helpers.can('edit', row),
        ariaLabel: (row) => `${row.name} - ${t('users.columns.emailVerified')}`,
        tooltip: (row) =>
          row.emailVerified ? t('users.verified.true') : t('users.verified.false'),
        onUpdate: async (item, next) => {
          await helpers.optimisticPatch({
            id: item.id,
            data: { emailVerified: next },
          })
        },
      }),
      dateTimeColumn<UserItem, string | null>({
        accessorKey: 'lastLoginAt',
        header: () => t('users.columns.lastLoginAt'),
        sortable: true,
        since: true,
        placeholder: t('table.ternary.blank'),
      }),
      actionsColumn<UserItem>({
        header: () => t('users.columns.actions'),
        actions: [
          {
            key: 'edit',
            label: () => t('actions.edit'),
            icon: Pencil,
            visible: (row) => helpers.can('edit', row),
            onClick: (item) => helpers.openEdit(item),
          },
          {
            key: 'toggleBan',
            label: (item) =>
              item.status === 'active' ? t('users.banAction') : t('users.unbanAction'),
            icon: Ban,
            grouped: true,
            visible: (row) => helpers.can('edit', row),
            onClick: (item) => {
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
            },
          },
          {
            key: 'delete',
            label: () => t('actions.delete'),
            icon: Trash2,
            grouped: true,
            variant: 'destructive',
            visible: (row) => helpers.can('delete', row),
            onClick: (item) => helpers.confirmDelete(item),
          },
        ],
      }),
    ],
    tabs: ({ t }) => [
      { key: 'all', label: t('users.tabs.all') },
      { key: 'admin', label: t('users.tabs.admin'), filterKey: 'role', value: 'admin' },
      { key: 'viewer', label: t('users.tabs.viewer'), filterKey: 'role', value: 'viewer' },
      { key: 'banned', label: t('users.tabs.banned'), filterKey: 'status', value: 'banned' },
    ],
    filters: ({ t }) => [
      {
        kind: 'select',
        key: 'role',
        label: t('users.facets.role'),
        options: [
          { label: t('users.role.admin'), value: 'admin' },
          { label: t('users.role.viewer'), value: 'viewer' },
        ],
      },
      {
        kind: 'select',
        key: 'status',
        label: t('users.facets.status'),
        options: [
          { label: t('users.status.active'), value: 'active' },
          { label: t('users.status.banned'), value: 'banned' },
        ],
      },
      {
        kind: 'ternary',
        key: 'emailVerified',
        label: t('users.facets.emailVerified'),
        mode: 'boolean',
        trueLabel: t('users.verified.true'),
        falseLabel: t('users.verified.false'),
      },
      {
        kind: 'ternary',
        key: 'lastLoginAt',
        label: t('users.columns.lastLoginAt'),
        mode: 'nullable',
      },
    ],
    bulkActions: ({ t, helpers }) => [
      {
        key: 'activate',
        label: t('users.bulk.activate'),
        icon: ShieldCheck,
        handler: async (ids) => {
          await helpers.runBulk('activate', ids, (id) =>
            helpers.dataProvider.update('users', id, { status: 'active' }),
          )
        },
      },
      {
        key: 'ban',
        label: t('users.bulk.ban'),
        icon: ShieldAlert,
        requireConfirm: true,
        handler: async (ids) => {
          await helpers.runBulk('ban', ids, (id) =>
            helpers.dataProvider.update('users', id, { status: 'banned' }),
          )
        },
      },
      {
        key: 'delete',
        label: t('users.bulk.delete'),
        icon: Trash2,
        variant: 'destructive',
        requireConfirm: true,
        handler: async (ids) => {
          await helpers.runBulk('delete', ids, (id) => helpers.dataProvider.deleteOne('users', id))
        },
      },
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
      formGrid({
        columns: 2,
        children: [
          textInput<UserFormValues>({
            name: 'name',
            label: () => t('users.form.nameLabel'),
            placeholder: () => t('users.form.namePlaceholder'),
            required: true,
          }),
          textInput<UserFormValues>({
            name: 'email',
            type: 'email',
            label: () => t('users.form.emailLabel'),
            placeholder: () => t('users.form.emailPlaceholder'),
            required: true,
          }),
          selectField<UserFormValues>({
            name: 'role',
            label: () => t('users.form.roleLabel'),
            options: () => [
              { label: t('users.role.admin'), value: 'admin' },
              { label: t('users.role.viewer'), value: 'viewer' },
            ],
          }),
          selectField<UserFormValues>({
            name: 'status',
            label: () => t('users.form.statusLabel'),
            options: () => [
              { label: t('users.status.active'), value: 'active' },
              { label: t('users.status.banned'), value: 'banned' },
            ],
          }),
          toggle<UserFormValues>({
            name: 'emailVerified',
            label: () => t('users.form.emailVerifiedLabel'),
            description: () => t('users.form.emailVerifiedHint'),
            columnSpan: 'full',
          }),
        ],
      }),
    ],
  },
})
