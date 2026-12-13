import {
  Alert, Button, Card, Grid, Group, Progress, Stack, Text, TextInput, Title, VisuallyHidden,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { IconAlertTriangle, IconClock, IconCreditCard, IconLock } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { bookingApi } from '../api/endpoints'
import { BookingSummary } from '../components/BookingSummary'
import { ErrorState, PageLoader } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { digitsOnly, formatCardNumber, formatExpiry, luhnValid, parseExpiry } from '../utils/card'
import { errorCode, errorMessage, notifyError, notifySuccess } from '../utils/errors'
import { useFormat } from '../utils/format'
import { PurchaseSteps } from '../components/bits'
import { useNow } from '../utils/useNow'
import { useAmbient } from '../utils/useAmbient'
import { usePageMeta } from '../utils/usePageMeta'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function CheckoutPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const bookingId = Number(useParams().bookingId)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const now = useNow()
  const [payError, setPayError] = useState<string | null>(null)

  const booking = useQuery({ queryKey: ['booking', bookingId, lang], queryFn: () => bookingApi.get(bookingId) })
  // a cancelled booking is usually one you replaced by starting another: find that one to send you back to it
  const mine = useQuery({
    queryKey: ['my-bookings', lang], queryFn: bookingApi.my, enabled: booking.data?.status === 'CANCELLED',
  })
  useAmbient(booking.data?.screening.movie.accentColor)
  usePageMeta(t('checkout.title'))

  const form = useForm({
    initialValues: { cardNumber: '', cardHolder: '', expiry: '', cvv: '' },
    validate: {
      cardNumber: (v) => (luhnValid(digitsOnly(v)) ? null : t('checkout.invalidNumber')),
      cardHolder: (v) => (v.trim() ? null : t('checkout.required')),
      expiry: (v) => (parseExpiry(v) ? null : t('checkout.invalidExpiry')),
      cvv: (v) => (/^\d{3,4}$/.test(v) ? null : t('checkout.invalidCvv')),
    },
  })

  const pay = useMutation({
    mutationFn: async (values: typeof form.values) => {
      const expiry = parseExpiry(values.expiry)!
      // fake "talking to the bank" delay, otherwise the mock feels too instant
      await sleep(1200)
      return bookingApi.pay(bookingId, {
        cardNumber: digitsOnly(values.cardNumber),
        cardHolder: values.cardHolder.trim(),
        expiryMonth: expiry.month,
        expiryYear: expiry.year,
        cvv: values.cvv,
      })
    },
    onMutate: () => setPayError(null),
    onSuccess: (paid) => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
      queryClient.setQueryData(['booking', bookingId, lang], paid)
      notifySuccess(t('checkout.success'))
      navigate(`/tickets/${bookingId}`, { replace: true, state: { justPaid: true } })
    },
    onError: (err) => {
      const code = errorCode(err)
      if (code === 'BOOKING_EXPIRED' || code === 'BOOKING_NOT_PENDING') booking.refetch()
      if (code === 'CARD_INVALID') form.setFieldError('cardNumber', errorMessage(err))
      else if (code === 'CARD_EXPIRED') form.setFieldError('expiry', errorMessage(err))
      else setPayError(errorMessage(err))
    },
  })

  const cancel = useMutation({
    mutationFn: () => bookingApi.cancel(bookingId),
    onSuccess: () => {
      notifySuccess(t('checkout.cancelled'))
      navigate(`/screenings/${booking.data?.screening.id}`, { replace: true })
    },
    onError: notifyError,
  })

  if (booking.isPending) return <PageLoader />
  if (booking.isError) return <ErrorState error={booking.error} onRetry={() => booking.refetch()} />

  const b = booking.data
  if (b.status === 'PAID' || b.status === 'REFUNDED') return <Navigate to={`/tickets/${b.id}`} replace />

  const expiresAt = new Date(b.expiresAt).getTime()
  const secondsLeft = Math.max(0, Math.floor((expiresAt - now) / 1000))
  const holdSeconds = Math.max(1, (expiresAt - new Date(b.createdAt).getTime()) / 1000)
  const expired = b.status !== 'PENDING' || secondsLeft === 0
  const holdWarning = expired || secondsLeft > 120 ? '' : t('checkout.minutesLeft', { count: secondsLeft > 60 ? 2 : 1 })
  const clock = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`
  const current = b.status === 'CANCELLED'
    ? mine.data?.find((x) => x.status === 'PENDING' && x.id !== b.id && new Date(x.expiresAt).getTime() > now)
    : undefined
  const askCancel = () => modals.openConfirmModal({
    title: t('checkout.cancelConfirmTitle'),
    children: <Text size="sm">{t('checkout.cancelConfirmText')}</Text>,
    labels: { confirm: t('checkout.cancelBooking'), cancel: t('checkout.keepBooking') },
    confirmProps: { color: 'red' },
    onConfirm: () => cancel.mutate(),
  })

  return (
    <Stack gap={28} maw={1040} mx="auto">
      <Group justify="space-between" align="center" gap="md">
        <Title order={1} fz={30} lts="-0.02em">{t('checkout.title')}</Title>
        <PurchaseSteps active={1} />
      </Group>
      {/* the clock ticks silently. screen readers hear about it twice, two minutes and one minute before the end */}
      <VisuallyHidden aria-live="polite">{holdWarning}</VisuallyHidden>

      {expired ? (
        <Alert color="gray" icon={<IconAlertTriangle />}
          title={b.status === 'CANCELLED' ? t('checkout.cancelledTitle') : t('checkout.expiredTitle')}>
          <Stack gap="sm" align="flex-start">
            <Text size="sm">
              {b.status !== 'CANCELLED' ? t('checkout.expiredText') : current ? t('checkout.replacedText') : t('checkout.cancelledText')}
            </Text>
            <Group gap="sm">
              {current && <Button component={Link} to={`/checkout/${current.id}`}>{t('checkout.toCurrent')}</Button>}
              <Button component={Link} to={`/screenings/${b.screening.id}`} variant="default">{t('checkout.chooseAgain')}</Button>
            </Group>
          </Stack>
        </Alert>
      ) : (
        <Card padding="md">
          <Group justify="space-between" mb={8}>
            <Group gap={8} c="dark.1">
              <IconClock size={17} />
              <Text size="sm">{t('checkout.timeLeft')}</Text>
            </Group>
            <Text fw={800} fz={20} className="num" c={secondsLeft < 60 ? 'red.4' : 'dark.0'}>{clock}</Text>
          </Group>
          <Progress value={Math.round((secondsLeft / holdSeconds) * 100)} color={secondsLeft < 60 ? 'red' : 'gray.5'}
            size={4} bg="dark.5" aria-label={t('checkout.timeLeft')} />
        </Card>
      )}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Card padding="lg">
            <Title order={2} fz={20} mb="md">{t('checkout.order')}</Title>
            <BookingSummary booking={b} />
            {/* away from Pay and asked first: one stray tap shouldn't throw the seats back */}
            {!expired && (
              <Button variant="subtle" color="gray" size="compact-sm" mt="md" ml={-8} style={{ alignSelf: 'flex-start' }} onClick={askCancel}
                loading={cancel.isPending} disabled={pay.isPending}>
                {t('checkout.cancelBooking')}
              </Button>
            )}
          </Card>
        </Grid.Col>
        {/* nothing to pay for anymore: no card form either */}
        {!expired && <Grid.Col span={{ base: 12, md: 6 }}>
          <Card padding="lg">
            <form onSubmit={form.onSubmit((values) => pay.mutate(values))}>
              <Stack gap="sm">
                <Group gap={6}>
                  <IconCreditCard size={22} />
                  <Title order={2} fz={20}>{t('checkout.cardTitle')}</Title>
                </Group>
                <TextInput label={t('checkout.cardNumber')} inputMode="numeric"
                  autoComplete="cc-number" {...form.getInputProps('cardNumber')}
                  onChange={(e) => form.setFieldValue('cardNumber', formatCardNumber(e.currentTarget.value))} />
                <TextInput label={t('checkout.cardHolder')} autoComplete="cc-name"
                  {...form.getInputProps('cardHolder')} />
                <Group grow>
                  <TextInput label={t('checkout.expiry')} inputMode="numeric" autoComplete="cc-exp"
                    {...form.getInputProps('expiry')}
                    onChange={(e) => form.setFieldValue('expiry', formatExpiry(e.currentTarget.value))} />
                  <TextInput label={t('checkout.cvv')} inputMode="numeric" autoComplete="cc-csc"
                    maxLength={4} {...form.getInputProps('cvv')}
                    onChange={(e) => form.setFieldValue('cvv', digitsOnly(e.currentTarget.value).slice(0, 4))} />
                </Group>

                {payError && <Alert color="red" icon={<IconAlertTriangle />}>{payError}</Alert>}

                <Button type="submit" size="lg" mt={4} leftSection={<IconLock size={16} />} loading={pay.isPending}>
                  {pay.isPending ? t('checkout.processing') : t('checkout.pay', { amount: f.money(b.totalCents) })}
                </Button>
                {/* on phones the timer up top is long gone by now */}
                <Text size="xs" c="dark.1" ta="center" hiddenFrom="md" className="num">{t('checkout.heldFor', { time: clock })}</Text>
              </Stack>
            </form>
          </Card>
        </Grid.Col>}
      </Grid>
    </Stack>
  )
}
