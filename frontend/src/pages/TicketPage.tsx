import { Alert, Anchor, Box, Button, Center, Group, Stack, Text, Title } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconArrowLeft, IconCalendarPlus, IconMapPin, IconReceiptRefund, IconTicket } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
import { bookingApi } from '../api/endpoints'
import { PurchaseSteps, StatusBadge } from '../components/bits'
import { BookingSummary } from '../components/BookingSummary'
import { ErrorState, PageLoader } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { notifyError, notifySuccess } from '../utils/errors'
import { localeOf, tallinnToday, toYmd, useFormat } from '../utils/format'
import { downloadIcs } from '../utils/ics'
import { useNow } from '../utils/useNow'
import { seatsByRow } from '../utils/seats'
import { useAmbient } from '../utils/useAmbient'
import { usePageMeta } from '../utils/usePageMeta'

export function TicketPage() {
  const { t } = useTranslation()
  const lang = useLang()
  const bookingId = Number(useParams().bookingId)
  const queryClient = useQueryClient()
  const f = useFormat()
  // the purchase steps only make sense on the way in, not when the ticket is reopened a week later
  const now = useNow(60_000)
  const justPaid = (useLocation().state as { justPaid?: boolean } | null)?.justPaid === true

  const booking = useQuery({ queryKey: ['booking', bookingId, lang], queryFn: () => bookingApi.get(bookingId) })
  useAmbient(booking.data?.screening.movie.accentColor)
  usePageMeta(booking.data ? `${booking.data.screening.movie.title} · ${t('ticket.title')}` : t('ticket.title'))

  const refund = useMutation({
    mutationFn: () => bookingApi.refund(bookingId),
    onSuccess: (updated) => {
      queryClient.setQueryData(['booking', bookingId, lang], updated)
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
      notifySuccess(t('ticket.refunded'))
    },
    onError: notifyError,
  })

  const askRefund = () => modals.openConfirmModal({
    title: t('ticket.refundConfirmTitle'),
    children: <Text size="sm">{t('ticket.refundConfirmText')}</Text>,
    labels: { confirm: t('ticket.refund'), cancel: t('common.cancel') },
    confirmProps: { color: 'red' },
    onConfirm: () => refund.mutate(),
  })

  if (booking.isPending) return <PageLoader />
  if (booking.isError) return <ErrorState error={booking.error} onRetry={() => booking.refetch()} />
  const b = booking.data
  const code = b.ticketCode?.slice(0, 8).toUpperCase()
  const upcoming = b.status === 'PAID' && new Date(b.screening.startsAt).getTime() > now
  // "in 3 days", "tomorrow", counted in Tallinn days
  const daysAway = (Date.parse(toYmd(b.screening.startsAt)) - Date.parse(tallinnToday())) / 86_400_000
  const when = [f.dateTime(b.screening.startsAt),
    upcoming && new Intl.RelativeTimeFormat(localeOf(), { numeric: 'auto' }).format(daysAway, 'day')].filter(Boolean).join(' · ')
  const seats = seatsByRow(b.seats, (row, list) => t('tickets.rowSeats', { row, seats: list }))
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.screening.cinema.address)}`

  return (
    <Stack gap={28} maw={940} mx="auto">
      <Group justify="space-between" align="center" gap="md">
        <Stack gap={6}>
          <Group gap="sm">
            <IconTicket size={30} color="var(--mantine-color-red-6)" aria-hidden="true" />
            <Title order={1} fz={30} lts="-0.02em">{t('ticket.title')}</Title>
            <StatusBadge status={b.status} />
          </Group>
          <Text c="dark.1" fw={600} className="num first-cap">{when}</Text>
        </Stack>
        {justPaid && b.status === 'PAID' && <PurchaseSteps active={3} />}
      </Group>

      {b.status === 'PENDING' && (
        <Alert color="gold" variant="light">
          <Button component={Link} to={`/checkout/${b.id}`} variant="light" color="gold">
            {t('ticket.continuePayment')}
          </Button>
        </Alert>
      )}

      <div className="ticket">
        <div className="ticket-main">
          <BookingSummary booking={b} />
          <Text size="xs" c="dark.2" mt="md">
            {[t('ticket.booking', { id: b.id }), b.cardLast4 && t('ticket.paidWith', { brand: b.cardBrand ?? '', last4: b.cardLast4 })]
              .filter(Boolean).join(' · ')}
          </Text>
        </div>
        <div className="ticket-stub">
          {b.status === 'PAID' && code ? (
            <Stack align="center" gap="sm">
              <Box p={10} bg="white" style={{ borderRadius: 12, lineHeight: 0 }}>
                <QRCodeSVG value={`CINEMA-TICKET:${b.ticketCode}`} size={168} level="M"
                  title={t('ticket.qr', { code })} />
              </Box>
              <Text size="sm" c="dark.1" ta="center" maw={220}>{t('ticket.showAtEntrance')}</Text>
              <Text size="xs" c="dark.2" className="num" fw={600} lts="0.08em">{t('ticket.code')} {code}</Text>
            </Stack>
          ) : (
            <Center h="100%" mih={200}>
              <StatusBadge status={b.status} />
            </Center>
          )}
        </div>
      </div>

      {/* the things you need on the day: the date in your calendar and the way there */}
      {upcoming && (
        <Group gap="sm">
          <Button variant="default" leftSection={<IconCalendarPlus size={16} />}
            onClick={() => downloadIcs(b, [`${t('movie.hall')} ${b.screening.hallName}`, seats, code && `${t('ticket.code')} ${code}`].filter(Boolean).join(' · '))}>
            {t('ticket.addToCalendar')}
          </Button>
          <Button variant="default" component="a" href={directions} target="_blank" rel="noreferrer"
            leftSection={<IconMapPin size={16} />}>
            {t('cinemas.directions')}
          </Button>
        </Group>
      )}

      {b.status === 'PAID' && (
        <Group justify="space-between">
          <Text size="sm" c="dark.2">
            {b.checkedInAt ? t('ticket.usedAt', { time: f.dateTime(b.checkedInAt) })
              : b.refundable ? t('ticket.refundHint') : t('ticket.notRefundable')}
          </Text>
          {b.refundable && (
            <Button variant="default" leftSection={<IconReceiptRefund size={16} />} onClick={askRefund}
              loading={refund.isPending}>
              {t('ticket.refund')}
            </Button>
          )}
        </Group>
      )}

      <Anchor component={Link} to="/tickets" size="sm" c="dark.2" fw={600} display="inline-flex"
        style={{ alignItems: 'center', gap: 6 }}>
        <IconArrowLeft size={15} aria-hidden="true" />{t('tickets.title')}
      </Anchor>
    </Stack>
  )
}
