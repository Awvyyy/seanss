import { Box, Button, Group, HoverCard, Skeleton, Stack, Text, Title } from '@mantine/core'
import type { BoxProps } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconArrowRight } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link } from 'react-router'
import { catalogApi } from '../api/endpoints'
import type { MovieDetails, ScreeningBrief } from '../api/types'
import { audioOf, localeOf, shortCinema, subtitlesOf, tallinnToday, useFormat } from '../utils/format'
import type { Slot } from '../utils/schedule'
import { almostFull, shared, slotsOf, useNowMinute } from '../utils/schedule'
import { DayPicker } from './bits'
import { EmptyState, ErrorState } from './PageState'

// the Showtimes block of a film page: the next screening you can still get as a big film-lit card,
// the rest of the day as rows beside it (under it on phones). no axis, no lanes
export function FilmSchedule({ movie, date, cinemaId, onDate, onCinema }: {
  movie: MovieDetails
  date: string
  cinemaId: string | null
  onDate: (ymd: string) => void
  onCinema: (id: string | null) => void
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const wide = useMediaQuery('(min-width: 62em)', true, { getInitialValueInEffect: false })
  const now = useNowMinute(date)
  const id = movie.id

  const cinemas = useQuery({ queryKey: ['cinemas'], queryFn: catalogApi.cinemas, staleTime: Infinity })
  // switching day or cinema keeps the old showtimes up (faded) until the new ones arrive.
  // only for the same film though, another film's times must never stand in
  const days = useQuery({
    queryKey: ['movie-days', id, cinemaId],
    queryFn: () => catalogApi.movieDays(id, cinemaId),
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
  })
  // always the whole day, the cinema switch filters it here so each cinema can show how many it has
  const schedule = useQuery({
    queryKey: ['movie-screenings', id, date],
    queryFn: () => catalogApi.movieScreenings(id, date),
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
  })

  const all = schedule.data ? slotsOf(schedule.data, date, movie.durationMin) : []
  const picked = cinemaId ? Number(cinemaId) : null
  const pickedName = cinemas.data?.find((c) => c.id === picked)?.name
  const slots = picked ? all.filter((s) => s.cinema.id === picked) : all
  const perCinema = new Map<number, number>()
  for (const s of all) perCinema.set(s.cinema.id, (perCinema.get(s.cinema.id) ?? 0) + 1)

  // today the ones that already started don't count anymore, they fold into one quiet line
  const upcoming = now === null ? slots : slots.filter((s) => s.start > now)
  const started = slots.length - upcoming.length
  const over = slots.length > 0 && upcoming.length === 0
  const cinemaCount = new Set(upcoming.map((s) => s.cinema.id)).size

  const counts = days.data ? Object.fromEntries(days.data.map((d) => [d.date, d.screenings])) : undefined
  // nothing (left) on this day -> offer the closest day that has something. past the end of the run, the last one
  const nextDay = days.data?.find((d) => d.date > date && d.screenings > 0)
  const today = tallinnToday()
  const lastDay = nextDay ? undefined : days.data?.filter((d) => d.date < date && d.date >= today && d.screenings > 0).pop()

  // said once in the line under the heading when the whole day shares it, instead of on every screening
  const format = shared(slots, (s) => s.format)
  const language = shared(slots, (s) => s.language)
  const subtitles = shared(slots, (s) => s.subtitles)

  const longDay = new Intl.DateTimeFormat(localeOf(), { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date(`${date}T12:00:00Z`))
  const howMany = over ? t('schedule.allStarted')
    : `${started > 0 ? t('schedule.screeningsLeft', { count: upcoming.length }) : t('schedule.screenings', { count: slots.length })} ${t('schedule.inCinemas', { count: cinemaCount })}`
  // each part keeps its words together, so a narrow screen breaks the line only at the dots
  const line = [
    longDay,
    slots.length > 0 && howMany,
    slots.length > 0 && !over && format === 'THREE_D' && '3D',
    slots.length > 0 && !over && language && audioOf(language, t),
    slots.length > 0 && !over && subtitles && subtitlesOf(subtitles, t),
  ].filter((part): part is string => !!part).map((part) => part.replace(/ /g, ' ')).join(' · ')

  // a quiet switch, not pills: the red of the picked day stays the only loud thing up here
  const cinemaSwitch = (
    <div role="group" aria-label={t('home.cinema')} className="cinema-switch">
      <button type="button" className="cinema-opt" aria-pressed={picked === null} onClick={() => onCinema(null)}>
        {t('home.allCinemas')}
      </button>
      {(cinemas.data ?? []).map((c) => {
        const n = perCinema.get(c.id) ?? 0
        return (
          <button key={c.id} type="button" className="cinema-opt" aria-pressed={picked === c.id}
            data-empty={n === 0 || undefined} onClick={() => onCinema(picked === c.id ? null : String(c.id))}>
            {shortCinema(c.name)}<span className="count">{n}</span>
          </button>
        )
      })}
    </div>
  )

  const toNextDay = nextDay && (
    <Button variant="default" rightSection={<IconArrowRight size={16} />} onClick={() => onDate(nextDay.date)}>
      {t('schedule.nextOn', { day: f.day(nextDay.date) })} · {t('schedule.screenings', { count: nextDay.screenings })}
    </Button>
  )
  const toLastDay = lastDay && (
    <Button variant="default" onClick={() => onDate(lastDay.date)}>{t('schedule.lastOn', { day: f.day(lastDay.date) })}</Button>
  )
  const startedTimes = slots.filter((s) => !upcoming.includes(s)).map((s) => f.time(s.screening.startsAt)).join(', ')

  let body
  if (schedule.isPending) body = <SpotlightSkeleton />
  else if (schedule.isError) body = null
  else if (slots.length === 0 && picked && all.length > 0) {
    // this cinema has nothing that day but others do: say so, and offer both ways out
    body = (
      <EmptyState title={t('schedule.cinemaEmpty', { cinema: pickedName ?? '' })}>
        <Group justify="center" gap="sm">
          <Button variant="default" onClick={() => onCinema(null)}>
            {t('home.allCinemas')} · {t('schedule.screenings', { count: all.length })}
          </Button>
          {toNextDay}
        </Group>
      </EmptyState>
    )
  } else if (slots.length === 0) {
    body = <EmptyState title={t('movie.noScreenings')}>{toNextDay ?? toLastDay}</EmptyState>
  } else if (over) {
    body = (
      <EmptyState title={t('schedule.overTitle')}>
        <Text size="sm" c="dark.1" ta="center" className="num">{t('schedule.startedEarlier', { times: startedTimes })}</Text>
        {toNextDay}
      </EmptyState>
    )
  } else {
    body = (
      <Spotlight slots={upcoming} startedTimes={started > 0 ? startedTimes : null} firstOfDay={slots[0]}
        now={now} languageShared={!!language && !!subtitles} formatShared={!!format} cinemaPicked={picked !== null} />
    )
  }

  return (
    <Stack gap="md" id="schedule" className="film-schedule" style={{ scrollMarginTop: 88 }}>
      <Group justify="space-between" align="flex-end" gap="md">
        <Stack gap={8} style={{ minWidth: 0 }}>
          <Title order={2} fz={28}>{t('movie.schedule')}</Title>
          <Text size="sm" c="dark.2" className="first-cap">{line}</Text>
        </Stack>
        {wide && cinemaSwitch}
      </Group>

      {/* same order at every width: which cinema, then which day */}
      {!wide && cinemaSwitch}
      <DayPicker value={date} onChange={onDate} counts={counts} more={7} />

      {schedule.isError && <ErrorState error={schedule.error} onRetry={() => schedule.refetch()} />}
      <div data-stale={schedule.isPlaceholderData || undefined}>{body}</div>
    </Stack>
  )
}

function Spotlight({ slots, startedTimes, firstOfDay, now, languageShared, formatShared, cinemaPicked }: {
  slots: Slot[]; startedTimes: string | null; firstOfDay: Slot; now: number | null
  languageShared: boolean; formatShared: boolean; cinemaPicked: boolean
}) {
  const { t } = useTranslation()
  const f = useFormat()
  // the lead is the first screening you can still buy. started ones never get here, so only sold out is left to skip
  const lead = slots.find((s) => s.screening.seatsFree > 0)
  // sold out ones sink to the end
  const rest = slots.filter((s) => s !== lead)
    .sort((a, b) => Number(a.screening.seatsFree === 0) - Number(b.screening.seatsFree === 0) || a.start - b.start)
  // why this one is the big one, said on the card: today it's the next, other days the first of the day
  const reason = !lead ? null
    : now !== null ? t('schedule.next', { time: f.countdown(lead.start - now) })
      : lead === firstOfDay ? t('schedule.firstOfDay') : t('schedule.firstFree')

  return (
    <Stack gap={14}>
      <div className="spotlight" data-layout={!lead ? 'list' : rest.length === 0 ? 'single' : undefined}>
        {lead && reason && (
          <LeadCard slot={lead} reason={reason} languageShared={languageShared} formatShared={formatShared} />
        )}
        {rest.length > 0 && (
          <div>
            {lead && <Title order={3} className="rest-label">{t('schedule.moreThatDay')}</Title>}
            <Stack gap={8}>
              {rest.map((slot) => (
                <SlotRow key={slot.screening.id} slot={slot} languageShared={languageShared} cinemaPicked={cinemaPicked} />
              ))}
            </Stack>
          </div>
        )}
      </div>
      {startedTimes && <Text size="sm" c="dark.2" className="num">{t('schedule.startedEarlier', { times: startedTimes })}</Text>}
    </Stack>
  )
}

// the screening you're most likely to buy, set like the ticket: billboard-size time, where, seats, one red action
function LeadCard({ slot, reason, languageShared, formatShared }: {
  slot: Slot; reason: string; languageShared: boolean; formatShared: boolean
}) {
  const { t } = useTranslation()
  const f = useFormat()
  const s = slot.screening
  // 3D already has its gold tag next to the hall. 2D only needs saying when the day mixes both
  const meta = [
    slot.cinema.address.replace(/, Tallinn$/, ''),
    !formatShared && s.format !== 'THREE_D' && '2D',
    !languageShared && audioOf(s.language, t),
    !languageShared && subtitlesOf(s.subtitles, t),
  ].filter(Boolean).join(' · ')

  return (
    <article className="lead-card">
      <div className="lead-time num">
        {f.time(s.startsAt)}
        <span className="lead-until">{reason} · {t('schedule.until', { time: f.time(slot.endsAt) })}</span>
      </div>
      <Text className="lead-where">
        {slot.cinema.name} · {t('movie.hall')} {s.hallName}
        {s.format === 'THREE_D' && <span className="fmt">3D</span>}
      </Text>
      <Text className="lead-meta">{meta}</Text>
      <div className="lead-seats">
        <SeatMeter screening={s} h={6} />
        <Group justify="space-between" mt={7} gap={8}>
          <Text size="sm" c={almostFull(s) ? 'dark.0' : 'dark.1'} fw={almostFull(s) ? 750 : 500} className="num">
            {almostFull(s) ? t('schedule.left', { count: s.seatsFree }) : t('schedule.seatsOf', { free: s.seatsFree, total: s.seatsTotal })}
          </Text>
          {s.vipFree > 0 && <Text size="sm" c="gold.6" fw={650} className="num">{t('schedule.vipFree', { count: s.vipFree })}</Text>}
        </Group>
      </div>
      <div className="lead-act">
        <Text className="lead-price num">{t('movie.from', { price: f.money(s.basePriceCents) })}</Text>
        <Button component={Link} to={`/screenings/${s.id}`} size="md" className="lead-cta" rightSection={<IconArrowRight size={18} />}>
          {t('schedule.chooseSeats')}
        </Button>
      </div>
    </article>
  )
}

// one of the other screenings: a row in the time-button material, the end time under the start.
// hovering it shows how full the hall is. sold out: not a link, says so where the seats go
function SlotRow({ slot, languageShared, cinemaPicked }: { slot: Slot; languageShared: boolean; cinemaPicked: boolean }) {
  const { t } = useTranslation()
  const f = useFormat()
  const s = slot.screening
  const start = f.time(s.startsAt)
  const end = f.time(slot.endsAt)
  const soldOut = s.seatsFree === 0
  const seats = seatsLabel(s, t)
  const price = t('movie.from', { price: f.money(s.basePriceCents) })
  const hall = `${t('movie.hall')} ${s.hallName}`
  const urgent = soldOut || almostFull(s)
  // with one cinema picked its name would just repeat on every row
  const details = [!cinemaPicked && hall, !languageShared && audioOf(s.language, t), !languageShared && subtitlesOf(s.subtitles, t)]
    .filter(Boolean).join(' · ')
  const body = (
    <>
      <span className="row-time num">
        {start}
        <span className="row-end">–{end}{s.format === 'THREE_D' && <span className="fmt">3D</span>}</span>
      </span>
      <span className="row-where">
        <b>{cinemaPicked ? hall : slot.cinema.name}</b>
        <small>
          {details}
          {/* phones have no room for a seats column, the count joins this line there */}
          <span className="row-seats-inline" data-strong={urgent || undefined}>{details && ' · '}{seats}</span>
        </small>
      </span>
      <span className="row-seats num" data-strong={urgent || undefined}>
        {!soldOut && <SeatMeter screening={s} className="row-meter" />}
        {seats}
      </span>
      <span className="row-price num">{soldOut ? null : price}</span>
    </>
  )
  if (soldOut) return <div className="slot-row" data-closed>{body}</div>

  const label = [
    `${start}–${end}`, s.format === 'THREE_D' && '3D', slot.cinema.name, hall,
    !languageShared && audioOf(s.language, t), !languageShared && subtitlesOf(s.subtitles, t),
    seats, s.vipFree > 0 && t('schedule.vipFree', { count: s.vipFree }), price,
  ].filter(Boolean).join(', ')
  // only what the row doesn't say already. it can't be hovered itself, so the pointer goes on to the next row
  return (
    <HoverCard openDelay={300} closeDelay={0} position="bottom-end" offset={6} width={240} withArrow arrowSize={10}
      classNames={{ dropdown: 'slot-pop', arrow: 'slot-pop-arrow' }}>
      <HoverCard.Target>
        <Link to={`/screenings/${s.id}`} className="slot-row" aria-label={label}>{body}</Link>
      </HoverCard.Target>
      <HoverCard.Dropdown aria-hidden="true">
        <Text fz={18} fw={800} lh={1.25} className="num">{start} – {end}</Text>
        <SeatMeter screening={s} mt={12} h={6} />
        <Group justify="space-between" mt={7} gap={8}>
          <Text size="xs" c="dark.1" className="num">{t('schedule.seatsOf', { free: s.seatsFree, total: s.seatsTotal })}</Text>
          {s.vipFree > 0 && <Text size="xs" c="gold.6" fw={650} className="num">{t('schedule.vipFree', { count: s.vipFree })}</Text>}
        </Group>
      </HoverCard.Dropdown>
    </HoverCard>
  )
}

// the white part is what's still free, the same thing the text under it counts
function SeatMeter({ screening, ...box }: { screening: ScreeningBrief } & BoxProps) {
  const free = screening.seatsTotal > 0 ? screening.seatsFree / screening.seatsTotal : 0
  return (
    <Box aria-hidden="true" {...box} className={['seat-meter', box.className].filter(Boolean).join(' ')}>
      <span style={{ width: `${free * 100}%` }} />
    </Box>
  )
}

function SpotlightSkeleton() {
  return (
    <div className="spotlight">
      <Skeleton h={318} radius={18} />
      <Stack gap={8}>
        <Skeleton h={12} w={130} mb={4} />
        {[0, 1, 2].map((i) => <Skeleton key={i} h={64} radius={12} />)}
      </Stack>
    </div>
  )
}

function seatsLabel(s: ScreeningBrief, t: TFunction) {
  if (s.seatsFree === 0) return t('schedule.soldOut')
  return almostFull(s) ? t('schedule.left', { count: s.seatsFree }) : t('schedule.free', { count: s.seatsFree })
}
