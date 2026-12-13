import { Group, Pagination, Select, Stack, Table, Text, TextInput, Tooltip } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { IconSearch } from '@tabler/icons-react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminApi } from '../../api/endpoints'
import type { AdminUser, Role } from '../../api/types'
import { useAuth } from '../../auth/useAuth'
import { EmptyState, ErrorState, PageLoader } from '../../components/PageState'
import { notifyError, notifySuccess } from '../../utils/errors'
import { useFormat } from '../../utils/format'

const ROLES: Role[] = ['USER', 'STAFF', 'ADMIN']

export function AdminUsersPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const { user: me } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [q] = useDebouncedValue(search.trim(), 250)
  const [role, setRole] = useState<Role | null>(null)
  const [page, setPage] = useState(1)

  const users = useQuery({
    queryKey: ['admin-users', q, role, page],
    queryFn: () => adminApi.users({ q, role, page: page - 1, size: 20 }),
    placeholderData: keepPreviousData,
  })

  const change = useMutation({
    mutationFn: ({ user, next }: { user: AdminUser; next: Role }) => adminApi.setRole(user.id, next),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      notifySuccess(t('admin.roleChanged', { name: updated.fullName, role: t(`roles.${updated.role}`) }))
    },
    onError: notifyError,
  })

  const ask = (user: AdminUser, next: Role) => modals.openConfirmModal({
    title: t('admin.roleConfirmTitle'),
    children: (
      <Stack gap="xs">
        <Text size="sm">{t('admin.roleConfirmText', { name: user.fullName, role: t(`roles.${next}`) })}</Text>
        {next === 'ADMIN' && <Text size="sm" c="gold.3">{t('admin.roleAdminWarn')}</Text>}
      </Stack>
    ),
    labels: { confirm: t('common.save'), cancel: t('common.cancel') },
    onConfirm: () => change.mutate({ user, next }),
  })

  const roleOptions = ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))

  return (
    <Stack gap="md">
      <Group gap="sm" align="flex-end">
        <TextInput w={300} leftSection={<IconSearch size={16} />} placeholder={t('admin.searchUsers')}
          aria-label={t('admin.searchUsers')} value={search}
          onChange={(e) => { setSearch(e.currentTarget.value); setPage(1) }} />
        <Select w={200} placeholder={t('admin.allRoles')} aria-label={t('admin.role')} clearable value={role}
          onChange={(v) => { setRole(v as Role | null); setPage(1) }} data={roleOptions} />
        {users.data && <Text size="sm" c="dark.1" pb={8}>{users.data.totalElements}</Text>}
      </Group>
      <Text size="sm" c="dark.1">{t('admin.roleHelp')}</Text>

      {users.isPending ? <PageLoader /> : users.isError ? (
        <ErrorState error={users.error} onRetry={() => users.refetch()} />
      ) : users.data.content.length === 0 ? <EmptyState title={t('admin.noUsers')} /> : (
        <>
          <Table.ScrollContainer minWidth={720}>
            <Table striped verticalSpacing="xs" className="admin-table">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('admin.customer')}</Table.Th>
                  <Table.Th>{t('admin.memberSince')}</Table.Th>
                  <Table.Th ta="right">{t('admin.bookingsCount')}</Table.Th>
                  <Table.Th w={210}>{t('admin.role')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {users.data.content.map((u) => {
                  const self = u.id === me?.id
                  const picker = (
                    <Select size="xs" w={190} data={roleOptions} value={u.role} allowDeselect={false} disabled={self}
                      aria-label={`${t('admin.role')}: ${u.fullName}`}
                      onChange={(v) => v && v !== u.role && ask(u, v as Role)} />
                  )
                  return (
                    <Table.Tr key={u.id}>
                      <Table.Td>
                        <Text size="sm">
                          {u.fullName}
                          {self && <Text span c="dark.1"> ({t('admin.you')})</Text>}
                        </Text>
                        <Text size="xs" c="dark.1">{u.email}</Text>
                      </Table.Td>
                      <Table.Td><Text size="sm" className="num">{f.date(u.memberSince)}</Text></Table.Td>
                      <Table.Td ta="right"><Text size="sm" className="num">{u.paidBookings}</Text></Table.Td>
                      <Table.Td>
                        {self ? <Tooltip label={t('admin.ownRoleHint')}><div>{picker}</div></Tooltip> : picker}
                      </Table.Td>
                    </Table.Tr>
                  )
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {users.data.totalPages > 1 && (
            <Group justify="center">
              <Pagination value={page} onChange={setPage} total={users.data.totalPages}
                getControlProps={(control) => ({ 'aria-label': t(`common.${control}Page`) })} />
            </Group>
          )}
        </>
      )}
    </Stack>
  )
}
