import { Box, Button, Card, Group, Stack, Text, Title, UnstyledButton } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { bookingApi } from '../api/endpoints'
import type { Booking } from '../api/types'
import { Poster, StatusBadge } from '../components/bits'
import { EmptyState, ErrorState, PageLoader } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { useFormat } from '../utils/format'
import { useNow } from '../utils/useNow'
import { seatsByRow } from '../utils/seats'
import { usePageMeta } from '../utils/usePageMeta'

export function MyTicketsPage() {
  const { t } = useTranslation()
  usePageMeta(t('tickets.title'))
  const lang = useLang()
  const bookings = useQuery({ queryKey: ['my-bookings', lang], queryFn: bookingApi.my })
  const now = useNow(60_000)

  if (bookings.isPending) return <PageLoader />
  if (bookings.isError) return <ErrorState error={bookings.error} onRetry={() => bookings.refetch()} />

  const isUpcoming = (b: Booking) => b.status !== 'REFUNDED' && new Date(b.screening.startsAt).getTime() > now
  const upcoming = bookings.data.filter(isUpcoming)
    .sort((a, b) => a.screening.startsAt.localeCompare(b.screening.startsAt))
  const past = bookings.data.filter((b) => !isUpcoming(b))

  return (
    <Stack gap="lg" maw={900} mx="auto">
      <Title order={1}>{t('tickets.title')}</Title>
      {bookings.data.length === 0 ? (
        <EmptyState title={t('tickets.empty')}>
          <Button component={Link} to="/">{t('tickets.browse')}</Button>
        </EmptyState>
      ) : (
        <>
          <Section title={t('tickets.upcoming')} list={upcoming} />
          {past.length > 0 && <Section title={t('tickets.past')} list={past} />}
        </>
      )}
    </Stack>
  )
}

function Section({ title, list }: { title: string; list: Booking[] }) {
  if (list.length === 0) return null
  return (
    <Stack gap="sm">
      <Title order={2} fz={20}>{title}</Title>
      {list.map((b) => <TicketRow key={b.id} booking={b} />)}
    </Stack>
  )
}

function TicketRow({ booking: b }: { booking: Booking }) {
  const { t } = useTranslation()
  const f = useFormat()
  const to = b.status === 'PENDING' ? `/checkout/${b.id}` : `/tickets/${b.id}`
  const seats = seatsByRow(b.seats, (row, list) => t('tickets.rowSeats', { row, seats: list }))
  return (
    <UnstyledButton component={Link} to={to} className="list-row">
      <Card padding="md" bg="transparent">
        <Group wrap="nowrap" gap="lg">
          <Box w={64} style={{ flexShrink: 0 }}>
            <Poster url={b.screening.movie.posterUrl} title={b.screening.movie.title} radius={6} />
          </Box>
          <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
            <Text fw={700} fz={17} lh={1.3} lineClamp={2}>{b.screening.movie.title}</Text>
            <Text size="sm" fw={600} className="num">{f.dateTime(b.screening.startsAt)}</Text>
            <Text size="xs" c="dark.2">
              {b.screening.cinema.name} · {t('movie.hall')} {b.screening.hallName} · {seats}
            </Text>
          </Stack>
          <Stack gap={4} align="flex-end">
            <StatusBadge status={b.status} />
            <Text fw={700} className="num">{f.money(b.totalCents)}</Text>
          </Stack>
        </Group>
      </Card>
    </UnstyledButton>
  )
}
