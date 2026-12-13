import {
  Avatar, Box, Button, Card, Divider, Group, Modal, PasswordInput, SegmentedControl, SimpleGrid, Skeleton, Stack, Text,
  TextInput, Title, UnstyledButton,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { IconChevronRight, IconDownload, IconLogout, IconTicket, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { bookingApi, profileApi } from '../api/endpoints'
import type { Booking } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { Backdrop, Poster, PosterRail } from '../components/bits'
import { LANGUAGE_NAMES, LANGUAGES } from '../i18n'
import type { Lang } from '../i18n'
import { useLang } from '../i18n/useLang'
import { errorCode, errorMessage, notifyError, notifySuccess } from '../utils/errors'
import { localeOf, toYmd, TZ, useFormat } from '../utils/format'
import { seatsByRow } from '../utils/seats'
import { useAmbient } from '../utils/useAmbient'
import { usePageMeta } from '../utils/usePageMeta'
import { SUPPORT_EMAIL } from '../utils/company'
import { useNow } from '../utils/useNow'

export function ProfilePage() {
  const { t } = useTranslation()
  const lang = useLang()
  const { user } = useAuth()
  const now = useNow(60_000)
  usePageMeta(t('profile.title'))
  const bookings = useQuery({ queryKey: ['my-bookings', lang], queryFn: bookingApi.my })

  // only paid tickets count, refunds and abandoned carts are not "your" screenings
  const paid = (bookings.data ?? []).filter((b) => b.status === 'PAID')
  const startsAt = (b: Booking) => new Date(b.screening.startsAt).getTime()
  const upcoming = paid.filter((b) => startsAt(b) > now).sort((a, b) => startsAt(a) - startsAt(b))
  const seen = paid.filter((b) => startsAt(b) <= now).sort((a, b) => startsAt(b) - startsAt(a))
  const seenMovies = [...new Map(seen.map((b) => [b.screening.movie.id, b.screening.movie])).values()]
  // one booking can hold several seats, the stats count tickets (seats), not bookings
  const tickets = (list: Booking[]) => list.reduce((sum, b) => sum + b.seats.length, 0)
  const stats = { upcoming: tickets(upcoming), watched: seenMovies.length, bought: tickets(paid) }
  const next = upcoming[0]
  // the whole page takes the light of the next film you are going to
  useAmbient(next?.screening.movie.accentColor)

  if (!user) return null
  const memberSince = new Intl.DateTimeFormat(localeOf(), { dateStyle: 'medium', timeZone: TZ }).format(new Date(user.memberSince))

  return (
    <Stack gap={40}>
      <Group justify="space-between" align="flex-end" gap="xl" className="profile-head">
        {/* minWidth 0 lets a long email truncate instead of pushing the page sideways on phones */}
        <Group gap={20} wrap="nowrap" style={{ minWidth: 0, maxWidth: '100%' }}>
          <Avatar size={84} radius={84} color="dark.4" variant="filled" fz={30} fw={800} style={{ flexShrink: 0 }}>{initials(user.fullName)}</Avatar>
          <Stack gap={4} style={{ minWidth: 0 }}>
            <Title order={1} className="title-xl" fz={{ base: 30, sm: 40 }} lh={1.05}>{user.fullName}</Title>
            <Text c="dark.1" truncate>{user.email}</Text>
            <Text size="sm" c="dark.2">{t('profile.memberSince', { date: memberSince })}</Text>
          </Stack>
        </Group>
        <SimpleGrid cols={3} spacing="xl">
          <Stat value={stats.upcoming} label={t('profile.upcomingStat', { count: stats.upcoming })} loading={bookings.isPending} />
          <Stat value={stats.watched} label={t('profile.watchedStat', { count: stats.watched })} loading={bookings.isPending} />
          <Stat value={stats.bought} label={t('profile.ticketsStat', { count: stats.bought })} loading={bookings.isPending} />
        </SimpleGrid>
      </Group>

      <Stack gap="md">
        <Title order={2} fz={24}>{t('profile.nextShow')}</Title>
        {bookings.isPending ? <Skeleton h={220} radius={18} /> : next ? <NextShow booking={next} later={upcoming.slice(1, 4)} now={now} /> : <NoTickets />}
      </Stack>

      {seenMovies.length > 0 && (
        <PosterRail heading={<Title order={2} fz={24}>{t('profile.seen')}</Title>}>
          {seenMovies.map((m) => (
            <Link key={m.id} to={`/movies/${m.id}`} className="rail-item">
              <div className="poster-link"><Poster url={m.posterUrl} title={m.title} radius={10} /></div>
              <Text fw={650} fz={15} lh={1.3} lineClamp={2} mt={10}>{m.title}</Text>
            </Link>
          ))}
        </PosterRail>
      )}

      <Stack gap="md">
        <Title order={2} fz={24}>{t('profile.settings')}</Title>
        <Settings />
      </Stack>
    </Stack>
  )
}

// later = the tickets after this one, they fill the right side of the billboard on wide screens
function NextShow({ booking: b, later, now }: { booking: Booking; later: Booking[]; now: number }) {
  const { t } = useTranslation()
  const f = useFormat()
  const m = b.screening.movie
  const seats = seatsByRow(b.seats, (row, list) => t('tickets.rowSeats', { row, seats: list }))

  return (
    <section className="billboard" style={{ '--film': m.accentColor ?? undefined } as CSSProperties}>
      {m.posterUrl && <Backdrop className="backdrop" src={m.posterUrl} />}
      <Group align="flex-end" justify="space-between" wrap="nowrap" gap={28} p={{ base: 20, sm: 28 }}>
        <Group align="flex-end" wrap="nowrap" gap={28} style={{ minWidth: 0 }}>
          <Box w={{ base: 96, sm: 132 }} className="showcase-poster" style={{ flexShrink: 0 }}>
            <Poster url={m.posterUrl} title={m.title} radius={10} />
          </Box>
          <Stack gap={8} style={{ minWidth: 0 }}>
            <Title order={3} fz={{ base: 24, sm: 34 }} lh={1.1}>{m.title}</Title>
            <Text fw={700} className="num">
              {f.dateTime(b.screening.startsAt)} <Text span c="dark.1" fw={500}>· {fromNow(b.screening.startsAt, now)}</Text>
            </Text>
            <Text size="sm" c="dark.1">
              {b.screening.cinema.name} · {t('movie.hall')} {b.screening.hallName} · {seats}
            </Text>
            <Group mt={6}>
              <Button component={Link} to={`/tickets/${b.id}`} leftSection={<IconTicket size={17} />}>{t('profile.openTicket')}</Button>
            </Group>
          </Stack>
        </Group>

        {later.length > 0 && (
          <Stack gap={8} w={320} visibleFrom="md" style={{ flexShrink: 0 }}>
            <Text size="sm" fw={600} c="dark.1">{t('profile.alsoUpcoming')}</Text>
            {later.map((l) => (
              <UnstyledButton key={l.id} component={Link} to={`/tickets/${l.id}`} className="soon-row">
                {l.screening.movie.posterUrl
                  ? <img src={l.screening.movie.posterUrl} alt="" className="search-poster" style={{ width: 28 }} />
                  : <span className="search-poster" style={{ width: 28 }} />}
                <Stack gap={1} style={{ flex: 1, minWidth: 0 }}>
                  <Text fw={650} fz={14} truncate>{l.screening.movie.title}</Text>
                  <Text fz={12} c="dark.1" className="num">{f.dateTime(l.screening.startsAt)}</Text>
                </Stack>
                <IconChevronRight size={16} color="var(--mantine-color-dark-2)" />
              </UnstyledButton>
            ))}
          </Stack>
        )}
      </Group>
    </section>
  )
}

function NoTickets() {
  const { t } = useTranslation()
  return (
    <Card padding="xl">
      <Stack gap="sm" align="flex-start">
        <IconTicket size={30} stroke={1.6} color="var(--mantine-color-dark-2)" />
        <Title order={3}>{t('profile.noUpcoming')}</Title>
        <Text c="dark.1" maw={420}>{t('profile.noUpcomingText')}</Text>
        <Button component={Link} to="/" mt={6}>{t('profile.browse')}</Button>
      </Stack>
    </Card>
  )
}

function Settings() {
  const { t, i18n } = useTranslation()
  const lang = useLang()
  const { user, setUser, logout } = useAuth()

  const nameForm = useForm({
    initialValues: { fullName: user?.fullName ?? '' },
    validate: { fullName: (v) => (v.trim() ? null : t('auth.required')) },
  })

  const passwordForm = useForm({
    initialValues: { currentPassword: '', newPassword: '' },
    validate: {
      currentPassword: (v) => (v ? null : t('auth.required')),
      newPassword: (v) => (v.length >= 8 && /\p{L}/u.test(v) && /\d/.test(v) ? null : t('auth.passwordHint')),
    },
  })

  const saveName = useMutation({
    mutationFn: (fullName: string) => profileApi.update(fullName.trim()),
    onSuccess: (updated) => {
      setUser(updated)
      notifySuccess(t('profile.saved'))
    },
    onError: notifyError,
  })

  const changePassword = useMutation({
    mutationFn: (v: typeof passwordForm.values) => profileApi.changePassword(v.currentPassword, v.newPassword),
    onSuccess: () => {
      passwordForm.reset()
      notifySuccess(t('profile.passwordChanged'))
    },
    onError: (err) => {
      if (errorCode(err) === 'WRONG_PASSWORD') passwordForm.setFieldError('currentPassword', errorMessage(err))
      else notifyError(err)
    },
  })

  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
      <Card padding="lg">
        <form onSubmit={nameForm.onSubmit((v) => saveName.mutate(v.fullName))}>
          <Stack>
            <Title order={3} fz={17}>{t('profile.personal')}</Title>
            <TextInput label={t('profile.email')} value={user?.email ?? ''} disabled description={t('profile.emailFixed', { email: SUPPORT_EMAIL })} />
            <TextInput label={t('profile.fullName')} {...nameForm.getInputProps('fullName')} />
            <Group><Button type="submit" loading={saveName.isPending}>{t('common.save')}</Button></Group>
          </Stack>
        </form>
      </Card>

      <Card padding="lg">
        <form onSubmit={passwordForm.onSubmit((v) => changePassword.mutate(v))}>
          <Stack>
            <Title order={3} fz={17}>{t('profile.changePassword')}</Title>
            <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }}
              label={t('profile.currentPassword')} autoComplete="current-password"
              {...passwordForm.getInputProps('currentPassword')} />
            <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }}
              label={t('profile.newPassword')} description={t('auth.passwordHint')} autoComplete="new-password"
              {...passwordForm.getInputProps('newPassword')} />
            <Group><Button type="submit" loading={changePassword.isPending}>{t('common.save')}</Button></Group>
          </Stack>
        </form>
      </Card>

      <Card padding="lg">
        <Stack>
          <Title order={3} fz={17}>{t('footer.account')}</Title>
          <Stack gap={6}>
            <Text size="sm" fw={500}>{t('profile.language')}</Text>
            <SegmentedControl fullWidth value={lang} onChange={(l) => i18n.changeLanguage(l as Lang)}
              data={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))} />
          </Stack>
          <Group>
            <Button variant="default" leftSection={<IconLogout size={16} />} onClick={logout}>{t('nav.logout')}</Button>
          </Group>
        </Stack>
      </Card>

      <YourData />
    </SimpleGrid>
  )
}

// download everything we keep, or leave for good
function YourData() {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const [confirming, setConfirming] = useState(false)

  const download = useMutation({
    mutationFn: profileApi.exportData,
    onSuccess: (data) => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `seanss-data-${toYmd(new Date().toISOString())}.json`
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
    onError: notifyError,
  })

  const form = useForm({
    initialValues: { password: '' },
    validate: { password: (v) => (v ? null : t('auth.required')) },
  })

  const remove = useMutation({
    mutationFn: (password: string) => profileApi.deleteAccount(password),
    // the auth guard sees a signed out user on /profile and takes them home
    onSuccess: () => {
      setConfirming(false)
      logout()
      notifySuccess(t('profile.deleted'))
    },
    // wrong password, a ticket still to use, too many tries: all of them belong next to the field
    onError: (err) => form.setFieldError('password', errorMessage(err)),
  })

  const close = () => {
    setConfirming(false)
    form.reset()
  }

  return (
    <Card padding="lg">
      <Stack>
        <Title order={3} fz={17}>{t('profile.data')}</Title>
        <Text size="sm" c="dark.1">{t('profile.dataText')}</Text>
        <Group>
          <Button variant="default" leftSection={<IconDownload size={16} />} loading={download.isPending}
            onClick={() => download.mutate()}>
            {t('profile.download')}
          </Button>
        </Group>
        <Divider my={4} />
        <Text size="sm" c="dark.1">{t('profile.deleteText')}</Text>
        <Group>
          <Button variant="subtle" color="red" c="red.3" leftSection={<IconTrash size={16} />} onClick={() => setConfirming(true)}>
            {t('profile.deleteAccount')}
          </Button>
        </Group>
      </Stack>

      <Modal opened={confirming} onClose={close} title={t('profile.deleteConfirmTitle')} centered>
        <form onSubmit={form.onSubmit((v) => remove.mutate(v.password))}>
          <Stack>
            <Text size="sm" c="dark.1">{t('profile.deleteConfirmText')}</Text>
            <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.showPassword') }}
              label={t('profile.deletePassword')} autoComplete="current-password" data-autofocus
              {...form.getInputProps('password')} />
            <Group justify="flex-end" gap="sm">
              <Button variant="default" onClick={close}>{t('common.cancel')}</Button>
              <Button type="submit" color="red" loading={remove.isPending} leftSection={<IconTrash size={16} />}>
                {t('profile.deleteConfirm')}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Card>
  )
}

function Stat({ value, label, loading }: { value: number; label: string; loading: boolean }) {
  return (
    <Stack gap={2} align="flex-start">
      {loading ? <Skeleton h={30} w={36} /> : <Text fw={800} fz={30} className="num" lh={1.1}>{value}</Text>}
      <Text size="xs" c="dark.2" fw={600} maw={110}>{label}</Text>
    </Stack>
  )
}

// "in 3 hours" for today, then calendar days: "tomorrow", "in 5 days", in the current language
function fromNow(iso: string, now: number) {
  const rtf = new Intl.RelativeTimeFormat(localeOf(), { numeric: 'auto' })
  const days = (Date.parse(toYmd(iso)) - Date.parse(toYmd(new Date(now).toISOString()))) / 86_400_000
  if (days >= 1) return rtf.format(Math.round(days), 'day')
  const minutes = (new Date(iso).getTime() - now) / 60_000
  if (minutes < 60) return rtf.format(Math.max(1, Math.round(minutes)), 'minute')
  return rtf.format(Math.round(minutes / 60), 'hour')
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

