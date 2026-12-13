import { ActionIcon, Alert, Anchor, Badge, Box, Button, Divider, Grid, Group, Stack, Text, Title } from '@mantine/core'
import { IconArrowLeft, IconCalendar, IconClock, IconInfoCircle, IconMapPin, IconX } from '@tabler/icons-react'
import { useInViewport } from '@mantine/hooks'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { bookingApi, catalogApi } from '../api/endpoints'
import type { SeatView } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { AgeBadge, Backdrop, FormatBadge, LanguageLine, Poster, PurchaseSteps } from '../components/bits'
import { ErrorState, PageLoader } from '../components/PageState'
import { SeatMapView } from '../components/SeatMapView'
import { useLang } from '../i18n/useLang'
import { errorCode, notifyError, notifyWarning } from '../utils/errors'
import { toYmd, useFormat } from '../utils/format'
import { useAmbient } from '../utils/useAmbient'
import { NotFoundPage } from './NotFoundPage'
import { usePageMeta } from '../utils/usePageMeta'

export function SeatsPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const id = Number(useParams().id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const storageKey = `cinema.seats.${id}`

  const screening = useQuery({ queryKey: ['screening', id, lang], queryFn: () => catalogApi.screening(id) })
  const seatMap = useQuery({
    queryKey: ['seats', id, user?.id ?? null],
    queryFn: () => catalogApi.seats(id),
    refetchInterval: 15_000,
  })
  useAmbient(screening.data?.movie.accentColor)
  usePageMeta(screening.data ? `${screening.data.movie.title} · ${t('seats.title')}` : t('seats.title'))

  // null = nothing picked by hand yet. stored selection survives the trip to the login page and back
  const [picked, setPicked] = useState<number[] | null>(() => {
    const stored = readStored(storageKey)
    return stored.length > 0 ? stored : null
  })

  const seatIndex = useMemo(() => {
    const index = new Map<number, { seat: SeatView; rowNo: number }>()
    seatMap.data?.rows.forEach((row) => row.seats.forEach((seat) => index.set(seat.id, { seat, rowNo: row.rowNo })))
    return index
  }, [seatMap.data])

  // back from checkout -> start with the seats this user is already holding
  const mine = useMemo(() => [...seatIndex.values()].filter((x) => x.seat.status === 'MINE').map((x) => x.seat.id),
    [seatIndex])
  const selected = picked ?? mine

  // if a seat got taken by someone else while we were looking, quietly drop it from the selection
  const chosen = useMemo(() => selected
    .map((seatId) => seatIndex.get(seatId))
    .filter((x): x is { seat: SeatView; rowNo: number } => !!x && (x.seat.status === 'FREE' || x.seat.status === 'MINE'))
    .sort((a, b) => a.rowNo - b.rowNo || a.seat.seatNo - b.seat.seatNo), [selected, seatIndex])

  const total = chosen.reduce((sum, c) => sum + c.seat.priceCents, 0)
  const summary = useInViewport()

  const toggle = (seat: SeatView) => {
    const current = chosen.map((c) => c.seat.id)
    if (current.includes(seat.id)) {
      setPicked(current.filter((seatId) => seatId !== seat.id))
      return
    }
    const max = seatMap.data?.maxSeats ?? 10
    if (current.length >= max) {
      notifyWarning(t('seats.maxSeats', { count: max }))
      return
    }
    setPicked([...current, seat.id])
  }

  const book = useMutation({
    mutationFn: () => bookingApi.create(id, chosen.map((c) => c.seat.id)),
    onSuccess: (booking) => {
      sessionStorage.removeItem(storageKey)
      navigate(`/checkout/${booking.id}`)
    },
    onError: (err) => {
      if (errorCode(err) === 'SEAT_TAKEN') {
        notifyWarning(t('seats.taken'))
        seatMap.refetch()
      } else {
        notifyError(err)
      }
    },
  })

  const onContinue = () => {
    if (!user) {
      sessionStorage.setItem(storageKey, JSON.stringify(chosen.map((c) => c.seat.id)))
      navigate('/login', { state: { from: location.pathname } })
      return
    }
    book.mutate()
  }

  if (screening.isPending || seatMap.isPending) return <PageLoader />
  if (screening.isError) {
    return screening.error instanceof ApiError && screening.error.status === 404
      ? <NotFoundPage />
      : <ErrorState error={screening.error} onRetry={() => screening.refetch()} />
  }
  if (seatMap.isError) return <ErrorState error={seatMap.error} onRetry={() => seatMap.refetch()} />

  const s = screening.data
  const open = seatMap.data.bookingOpen

  return (
    <Stack gap={28} style={{ '--film': s.movie.accentColor ?? undefined } as CSSProperties}>
      {/* same film light as the film page, it also falls on the hall below */}
      <section className="movie-hero">
        {s.movie.posterUrl && <Backdrop className="hero-backdrop" src={s.movie.posterUrl} />}
        <Group justify="space-between" align="center" gap="md">
          <Anchor component={Link} to={`/movies/${s.movie.id}?date=${toYmd(s.startsAt)}`} size="sm" c="dark.1" fw={600}>
            <Group gap={6}><IconArrowLeft size={16} />{s.movie.title}</Group>
          </Anchor>
          <PurchaseSteps active={0} />
        </Group>

        <Group align="center" wrap="nowrap" gap="lg" mt={24}>
          <Box w={84} style={{ flexShrink: 0 }} visibleFrom="xs" className="showcase-poster">
            <Poster url={s.movie.posterUrl} title={s.movie.title} radius={10} />
          </Box>
          <Stack gap={6}>
            <Group gap="xs">
              <Title order={1} className="title-xl" fz={{ base: 28, sm: 38 }}>{s.movie.title}</Title>
              <AgeBadge rating={s.movie.ageRating} />
              <FormatBadge format={s.format} />
            </Group>
            <Group gap="lg" c="dark.1">
              <Group gap={6}><IconCalendar size={16} /><Text fw={650} c="dark.0" className="num">{f.dateTime(s.startsAt)}</Text></Group>
              <Group gap={6}><IconMapPin size={16} /><Text size="sm">{s.cinema.name} · {t('movie.hall')} {s.hallName}</Text></Group>
              <Text size="sm">{f.duration(s.movie.durationMin)}</Text>
            </Group>
            <LanguageLine language={s.language} subtitles={s.subtitles} />
          </Stack>
        </Group>
      </section>

      {!open && <Alert color="gray" variant="light" icon={<IconInfoCircle />}>{t('seats.closed')}</Alert>}

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: 8 }}>
          <SeatMapView map={seatMap.data} selected={new Set(chosen.map((c) => c.seat.id))} onToggle={toggle}
            disabled={!open || book.isPending} />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Box p="lg" className="glass-card" style={{ position: 'sticky', top: 88 }} ref={summary.ref}>
            <Stack gap="md">
              <Title order={2} fz={20}>{t('seats.selected')}</Title>
              {chosen.length === 0 ? (
                <Text c="dark.1" size="sm">{t('seats.none')}</Text>
              ) : (
                <Stack gap={6}>
                  {chosen.map(({ seat, rowNo }) => {
                    const label = t('seats.seatLabel', { row: rowNo, seat: seat.seatNo })
                    return (
                      <Group key={seat.id} justify="space-between" wrap="nowrap" className="picked-seat">
                        <Group gap={8} wrap="nowrap">
                          <Text size="sm" fw={600}>{label}</Text>
                          {seat.type === 'VIP' && <Badge color="gold" variant="light" size="xs">VIP</Badge>}
                        </Group>
                        <Group gap={6} wrap="nowrap">
                          <Text size="sm" className="num">{f.money(seat.priceCents)}</Text>
                          <ActionIcon variant="subtle" color="gray" size="lg" radius="xl" disabled={book.isPending}
                            aria-label={t('seats.remove', { seat: label })} onClick={() => toggle(seat)}>
                            <IconX size={14} />
                          </ActionIcon>
                        </Group>
                      </Group>
                    )
                  })}
                </Stack>
              )}
              <Divider color="rgb(var(--ink-rgb) / 0.1)" />
              <Group justify="space-between" align="baseline">
                <Text fw={650} c="dark.1">{t('seats.total')}</Text>
                <Text fw={800} fz={26} className="num">{f.money(total)}</Text>
              </Group>
              <Button size="lg" fullWidth disabled={!open || chosen.length === 0} loading={book.isPending} onClick={onContinue}>
                {user ? t('seats.continue') : t('seats.loginToContinue')}
              </Button>
              <Group gap={6} c="dark.1" wrap="nowrap">
                <IconClock size={14} />
                <Text size="xs">{t('seats.holdInfo')}</Text>
              </Group>
            </Stack>
          </Box>
        </Grid.Col>
      </Grid>

      {/* phones: the map is taller than the screen, so the total and the button ride along at the bottom
          until the summary card itself scrolls into view */}
      {chosen.length > 0 && !summary.inViewport && (
        <Box hiddenFrom="md" className="seats-bar">
          <div>
            <Text size="xs" c="dark.1">{t('seats.count', { count: chosen.length })}</Text>
            <Text fw={800} fz={20} lh={1.2} className="num">{f.money(total)}</Text>
          </div>
          <Button size="md" disabled={!open} loading={book.isPending} onClick={onContinue}>
            {user ? t('seats.continue') : t('seats.loginToContinue')}
          </Button>
        </Box>
      )}
    </Stack>
  )
}

function readStored(key: string): number[] {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value.filter((v) => typeof v === 'number') : []
  } catch {
    return []
  }
}
