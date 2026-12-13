import { Group, Pagination, Select, Stack, Table, Text, TextInput } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconSearch } from '@tabler/icons-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminApi } from '../../api/endpoints'
import type { BookingStatus } from '../../api/types'
import { StatusBadge } from '../../components/bits'
import { EmptyState, ErrorState, PageLoader } from '../../components/PageState'
import { useLang } from '../../i18n/useLang'
import { useFormat } from '../../utils/format'
import { seatsByRow } from '../../utils/seats'

const STATUSES: BookingStatus[] = ['PENDING', 'PAID', 'REFUNDED', 'EXPIRED', 'CANCELLED']

export function AdminBookingsPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const [status, setStatus] = useState<BookingStatus | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [q] = useDebouncedValue(search.trim(), 250)

  const bookings = useQuery({
    queryKey: ['admin-bookings', status, q, page, lang],
    queryFn: () => adminApi.bookings({ status, q, page: page - 1, size: 20 }),
    placeholderData: keepPreviousData,
  })

  return (
    <Stack gap="md">
      <Group>
        {/* a booking number, the code from a ticket, or the customer's email */}
        <TextInput w={300} leftSection={<IconSearch size={16} />} placeholder={t('admin.searchBookings')}
          aria-label={t('admin.searchBookings')} value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1) }} />
        <Select w={240} placeholder={t('admin.allStatuses')} aria-label={t('admin.status')} clearable value={status}
          onChange={(v) => { setStatus(v as BookingStatus | null); setPage(1) }}
          data={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
        {bookings.data && <Text size="sm" c="dimmed">{bookings.data.totalElements}</Text>}
      </Group>

      {bookings.isPending ? <PageLoader /> : bookings.isError ? (
        <ErrorState error={bookings.error} onRetry={() => bookings.refetch()} />
      ) : bookings.data.content.length === 0 ? <EmptyState title={t('admin.noBookings')} /> : (
        <>
          <Table.ScrollContainer minWidth={900}>
            <Table striped verticalSpacing="xs" className="admin-table">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>#</Table.Th>
                  <Table.Th>{t('admin.createdAt')}</Table.Th>
                  <Table.Th>{t('admin.customer')}</Table.Th>
                  <Table.Th>{t('admin.movie')}</Table.Th>
                  <Table.Th>{t('admin.time')}</Table.Th>
                  <Table.Th>{t('admin.seats')}</Table.Th>
                  <Table.Th>{t('admin.total')}</Table.Th>
                  <Table.Th>{t('admin.status')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {bookings.data.content.map((b) => (
                  <Table.Tr key={b.id}>
                    <Table.Td>{b.id}</Table.Td>
                    <Table.Td><Text size="sm">{f.shortDateTime(b.createdAt)}</Text></Table.Td>
                    <Table.Td>
                      <Text size="sm">{b.userName}</Text>
                      <Text size="xs" c="dimmed">{b.userEmail}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{b.movieTitle}</Text>
                      <Text size="xs" c="dimmed">{b.cinemaName} · {t('movie.hall')} {b.hallName}</Text>
                    </Table.Td>
                    <Table.Td><Text size="sm">{f.shortDateTime(b.startsAt)}</Text></Table.Td>
                    <Table.Td>
                      <Text size="xs">
                        {seatsByRow(b.seats.map((x) => ({ rowNo: Number(x.split('-')[0]), seatNo: Number(x.split('-')[1]) })),
                          (row, list) => t('tickets.rowSeats', { row, seats: list }))}
                      </Text>
                    </Table.Td>
                    <Table.Td>{f.money(b.totalCents)}</Table.Td>
                    <Table.Td><StatusBadge status={b.status} /></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {bookings.data.totalPages > 1 && (
            <Group justify="center">
              <Pagination value={page} onChange={setPage} total={bookings.data.totalPages}
                getControlProps={(control) => ({ 'aria-label': t(`common.${control}Page`) })} />
            </Group>
          )}
        </>
      )}
    </Stack>
  )
}
