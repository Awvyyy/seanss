import { Alert, Anchor, Box, Button, Center, Group, Stack, Text, Title } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconReceiptRefund, IconTicket } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { bookingApi } from '../api/endpoints'
import { PurchaseSteps, StatusBadge } from '../components/bits'
import { BookingSummary } from '../components/BookingSummary'
import { ErrorState, PageLoader } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { notifyError, notifySuccess } from '../utils/errors'
import { useFormat } from '../utils/format'
import { useAmbient } from '../utils/useAmbient'
import { usePageMeta } from '../utils/usePageMeta'

export function TicketPage() {
  const { t } = useTranslation()
  const lang = useLang()
  const bookingId = Number(useParams().bookingId)
  const queryClient = useQueryClient()
  const f = useFormat()

  const booking = useQuery({ queryKey: ['booking', bookingId, lang], queryFn: () => bookingApi.get(bookingId) })
  useAmbient(booking.data?.screening.movie.accentColor)
  usePageMeta(booking.data ? `${t('ticket.title')} #${booking.data.id} · ${booking.data.screening.movie.title}` : t('ticket.title'))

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

  return (
    <Stack gap={28} maw={940} mx="auto">
      <Group justify="space-between" align="center" gap="md">
        <Group gap="sm">
          <IconTicket size={30} color="var(--mantine-color-red-6)" />
          <Title order={1} fz={30} lts="-0.02em">{t('ticket.title')} #{b.id}</Title>
          <StatusBadge status={b.status} />
        </Group>
        {b.status === 'PAID' && <PurchaseSteps active={3} />}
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
          {b.cardLast4 && (
            <Text size="xs" c="dark.2" mt="md">
              {t('ticket.paidWith', { brand: b.cardBrand ?? '', last4: b.cardLast4 })}
            </Text>
          )}
        </div>
        <div className="ticket-stub">
          {b.status === 'PAID' && b.ticketCode ? (
            <Stack align="center" gap="sm">
              <Box p={10} bg="white" style={{ borderRadius: 12, lineHeight: 0 }}>
                <QRCodeSVG value={`CINEMA-TICKET:${b.ticketCode}`} size={168} level="M" />
              </Box>
              <Text size="sm" c="dark.1" ta="center" maw={220}>{t('ticket.showAtEntrance')}</Text>
              <Text size="xs" c="dark.2" className="num" fw={600} lts="0.08em">
                {b.ticketCode.slice(0, 8).toUpperCase()}
              </Text>
            </Stack>
          ) : (
            <Center h="100%" mih={200}>
              <StatusBadge status={b.status} />
            </Center>
          )}
        </div>
      </div>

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

      <Anchor component={Link} to="/tickets" size="sm" c="dark.2" fw={600}>← {t('tickets.title')}</Anchor>
    </Stack>
  )
}
