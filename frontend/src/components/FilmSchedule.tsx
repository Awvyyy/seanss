import { Box, Button, Group, HoverCard, SimpleGrid, Skeleton, Stack, Text, Title } from '@mantine/core'
import type { BoxProps } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconArmchair, IconArrowRight, IconMapPin } from '@tabler/icons-react'
import { useQuery } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { Link } from 'react-router'
import { catalogApi } from '../api/endpoints'
import type { Cinema, MovieDetails, ScreeningBrief } from '../api/types'
import { formatLanguages, localeOf, shortCinema, useFormat } from '../utils/format'
import type { Slot } from '../utils/schedule'
import { almostFull, axisOf, occupancy, packRows, partOf, shared, slotsOf, useNowMinute } from '../utils/schedule'
import { DayPicker, FormatBadge } from './bits'
import { EmptyState, ErrorState } from './PageState'

// the Showtimes block of a film page. computers get the day as a timeline (a lane per cinema, a block per
// screening as long as the film), phones a plain list by time, both from the same data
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
  // always the whole day, the cinema chips filter it here so each can show how many it has
  const schedule = useQuery({
    queryKey: ['movie-screenings', id, date],
    queryFn: () => catalogApi.movieScreenings(id, date),
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
  })

  const all = schedule.data ? slotsOf(schedule.data, date, movie.durationMin) : []
  const picked = cinemaId ? Number(cinemaId) : null
  const slots = picked ? all.filter((s) => s.cinema.id === picked) : all
  const perCinema = new Map<number, number>()
  for (const s of all) perCinema.set(s.cinema.id, (perCinema.get(s.cinema.id) ?? 0) + 1)
  const cinemaCount = new Set(slots.map((s) => s.cinema.id)).size

  const counts = days.data ? Object.fromEntries(days.data.map((d) => [d.date, d.screenings])) : undefined
  // empty day -> offer the closest one that has something
  const nextDay = days.data?.find((d) => d.date > date && d.screenings > 0)?.date

  // said once up here when the whole day shares it, instead of on every screening
  const format = shared(slots, (s) => s.format)
  const language = shared(slots, (s) => s.language)
  const subtitles = shared(slots, (s) => s.subtitles)
  const facts = slots.length === 0 ? [] : [
    format && (format === 'THREE_D' ? '3D' : '2D'),
    language && audioOf(language, t),
    subtitles && subtitlesOf(subtitles, t),
  ].filter((x): x is string => !!x)

  const longDay = new Intl.DateTimeFormat(localeOf(), { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
    .format(new Date(`${date}T12:00:00Z`))
  const summary = slots.length > 0
    ? `${t('schedule.screenings', { count: slots.length })} ${t('schedule.inCinemas', { count: cinemaCount })}`
    : null

  const chips = (
    <div role="group" aria-label={t('home.cinema')} className="chip-row">
      <button type="button" className="filter-chip" aria-pressed={picked === null} onClick={() => onCinema(null)}>
        {t('home.allCinemas')}
      </button>
      {(cinemas.data ?? []).map((c) => {
        const n = perCinema.get(c.id) ?? 0
        return (
          <button key={c.id} type="button" className="filter-chip" aria-pressed={picked === c.id}
            data-empty={n === 0 || undefined} onClick={() => onCinema(picked === c.id ? null : String(c.id))}>
            {shortCinema(c.name)}<span className="count">{n}</span>
          </button>
        )
      })}
    </div>
  )

  return (
    <Stack gap="md" id="schedule" className="film-schedule" style={{ scrollMarginTop: 88 }}>
      <Group justify="space-between" align="flex-end" gap="md">
        <Stack gap={10} style={{ minWidth: 0 }}>
          <Title order={2} fz={28}>{t('movie.schedule')}</Title>
          <Group gap={8} wrap="wrap">
            <Text size="sm" c="dark.2" className="first-cap">
              {[longDay, summary].filter(Boolean).join(' · ')}
            </Text>
            {facts.map((x) => <span key={x} className="fact-tag">{x}</span>)}
          </Group>
        </Stack>
        {wide && chips}
      </Group>

      <DayPicker value={date} onChange={onDate} counts={counts} more={7} />
      {!wide && chips}

      {schedule.isError && <ErrorState error={schedule.error} onRetry={() => schedule.refetch()} />}
      <div data-stale={schedule.isPlaceholderData || undefined}>
        {schedule.isPending ? (wide ? <TimelineSkeleton /> : <ListSkeleton />) : schedule.isError ? null : slots.length === 0 ? (
          <EmptyState title={t('movie.noScreenings')}>
            {nextDay && (
              <Button variant="default" rightSection={<IconArrowRight size={16} />} onClick={() => onDate(nextDay)}>
                {f.plainDate(nextDay)}
              </Button>
            )}
          </EmptyState>
        ) : wide ? (
          <ScheduleTimeline slots={slots} now={now} durationMin={movie.durationMin} />
        ) : (
          <ScheduleList slots={slots} now={now} languageShared={!!language && !!subtitles} />
        )}
      </div>
    </Stack>
  )
}

const ROW = 60
const ROW_GAP = 10
const LANE_PAD = 18

function ScheduleTimeline({ slots, now, durationMin }: { slots: Slot[]; now: number | null; durationMin: number }) {
  const { t } = useTranslation()
  const f = useFormat()
  const { from, to } = axisOf(slots)
  const span = to - from
  const pct = (minute: number) => ((minute - from) / span) * 100
  const showNow = now !== null && now > from && now < to
  const step = span > 600 ? 120 : 60
  const hours: number[] = []
  for (let m = from; m <= to; m += step) hours.push(m)

  // a lane per cinema, always in the same order so a cinema keeps its place from day to day
  const lanes: { cinema: Cinema; slots: Slot[] }[] = []
  for (const slot of slots) {
    const lane = lanes.find((l) => l.cinema.id === slot.cinema.id)
    if (lane) lane.slots.push(slot)
    else lanes.push({ cinema: slot.cinema, slots: [slot] })
  }
  lanes.sort((a, b) => a.cinema.id - b.cinema.id)

  return (
    <div className="timeline" style={{ '--hours': span / 60 } as CSSProperties}>
      <div className="timeline-row timeline-axis" aria-hidden="true">
        <span>{t('schedule.tallinnTime')}</span>
        <div className="timeline-hours num">
          {/* the now pill wins over an hour label it would sit on */}
          {hours.filter((m) => !showNow || Math.abs(m - now) > span * 0.055).map((m) => (
            <span key={m} style={{ left: `${pct(m)}%` }} data-edge={m === from ? 'start' : m === to ? 'end' : undefined}>
              {hourLabel(m)}
            </span>
          ))}
          {showNow && (
            <span className="timeline-now-pill" style={{ left: `${pct(now)}%` }}>{t('schedule.now', { time: clockLabel(now) })}</span>
          )}
        </div>
      </div>

      <div className="timeline-lanes">
        {showNow && (
          <div className="timeline-overlay" aria-hidden="true">
            <div className="timeline-past" style={{ width: `${pct(now)}%` }} />
            <div className="timeline-now" style={{ left: `${pct(now)}%` }} />
          </div>
        )}
        {lanes.map(({ cinema, slots: laneSlots }) => {
          const rows = packRows(laneSlots)
          return (
            <div key={cinema.id} className="timeline-row timeline-lane">
              <div className="timeline-cinema">
                <Text fw={700} fz={16} truncate>{cinema.name}</Text>
                <Group gap={5} c="dark.2" wrap="nowrap">
                  <IconMapPin size={14} style={{ flexShrink: 0 }} aria-hidden="true" />
                  <Text size="sm" truncate>{cinema.address.replace(/, Tallinn$/, '')}</Text>
                </Group>
              </div>
              <div className="timeline-track" style={{ height: LANE_PAD * 2 + rows.length * ROW + (rows.length - 1) * ROW_GAP }}>
                {rows.map((row, r) => row.map((slot) => (
                  <SlotBlock key={slot.screening.id} slot={slot} started={now !== null && slot.start <= now} style={{
                    left: `${pct(slot.start)}%`,
                    width: `max(76px, ${pct(slot.end) - pct(slot.start)}%)`,
                    top: LANE_PAD + r * (ROW + ROW_GAP),
                  }} />
                )))}
              </div>
            </div>
          )
        })}
      </div>

      <div className="timeline-legend" aria-hidden="true">
        <span><span className="legend-meter"><span /></span>{t('schedule.legendFull')}</span>
        {showNow && <span><span className="legend-past" />{t('schedule.legendPast')}</span>}
        <span>{t('schedule.legendLength', { duration: f.duration(durationMin) })}</span>
      </div>
    </div>
  )
}

// a screening that started while the page was open stays on the line, but dimmed and not a link anymore
function SlotBlock({ slot, started, style }: { slot: Slot; started: boolean; style: CSSProperties }) {
  const { t } = useTranslation()
  const f = useFormat()
  const s = slot.screening
  const start = f.time(s.startsAt)
  const end = f.time(slot.endsAt)
  const seats = seatsLabel(s, t)
  const body = (
    <>
      <span className="slot-time">
        <b className="num">{start}</b><span className="slot-end num">–{end}</span>
        <FormatBadge format={s.format} />
      </span>
      {/* a narrow block swaps the worded seat count for a chair and a number */}
      <span className="slot-meta" data-strong={almostFull(s) || undefined}>
        {t('movie.hall')} {s.hallName}<span className="slot-seats-long">&nbsp;· {seats}</span>
        <span className="slot-seats-short" aria-hidden={s.seatsFree > 0 || undefined}>
          {s.seatsFree === 0 ? seats : <><IconArmchair size={13} stroke={1.8} />{s.seatsFree}</>}
        </span>
      </span>
      <span className="slot-meter" aria-hidden="true"><span style={{ width: `${occupancy(s) * 100}%` }} /></span>
    </>
  )
  if (s.seatsFree === 0 || started) return <div className="slot" data-full style={style}>{body}</div>

  const label = [`${start}–${end}`, slot.cinema.name, `${t('movie.hall')} ${s.hallName}`, seats,
    t('movie.from', { price: f.money(s.basePriceCents) })].join(', ')
  return (
    <HoverCard openDelay={120} closeDelay={120} position="bottom" offset={10} width={300} withArrow arrowSize={12}
      classNames={{ dropdown: 'slot-pop', arrow: 'slot-pop-arrow' }}>
      <HoverCard.Target>
        <Link to={`/screenings/${s.id}`} className="slot" style={style} aria-label={label}>{body}</Link>
      </HoverCard.Target>
      <HoverCard.Dropdown>
        <Text size="sm" c="dark.1" fw={600}>{slot.cinema.name} · {t('movie.hall')} {s.hallName}</Text>
        <Text fz={24} fw={800} lh={1.25} mt={2} className="num">{start} – {end}</Text>
        <Text size="sm" c="dark.1" mt={4}>
          {[s.format === 'THREE_D' ? '3D' : '2D', audioOf(s.language, t), subtitlesOf(s.subtitles, t)].join(' · ')}
        </Text>
        <SeatMeter screening={s} mt={14} h={6} />
        <Group justify="space-between" mt={7} gap={8}>
          <Text size="xs" c="dark.1" className="num">{t('schedule.seatsOf', { free: s.seatsFree, total: s.seatsTotal })}</Text>
          {s.vipFree > 0 && <Text size="xs" c="gold.6" fw={650} className="num">{t('schedule.vipFree', { count: s.vipFree })}</Text>}
        </Group>
        <Group justify="space-between" align="center" mt={16} wrap="nowrap" gap={8}>
          <Text size="sm" c="dark.0" fw={600} className="num">{t('movie.from', { price: f.money(s.basePriceCents) })}</Text>
          <Button component={Link} to={`/screenings/${s.id}`} size="sm" rightSection={<IconArrowRight size={16} />}>
            {t('schedule.chooseSeats')}
          </Button>
        </Group>
      </HoverCard.Dropdown>
    </HoverCard>
  )
}

function ScheduleList({ slots, now, languageShared }: { slots: Slot[]; now: number | null; languageShared: boolean }) {
  const { t } = useTranslation()
  const f = useFormat()
  const next = now === null ? undefined : slots.find((s) => s.start > now && s.screening.seatsFree > 0)
  const parts = (['morning', 'afternoon', 'evening'] as const)
    .map((part) => ({ part, items: slots.filter((s) => partOf(s.start) === part) }))
    .filter((p) => p.items.length > 0)

  return (
    <Stack gap={22}>
      {parts.map(({ part, items }) => (
        <Stack key={part} gap={10}>
          <Title order={3} className="part-label">{t(`schedule.parts.${part}`)}</Title>
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing={10} verticalSpacing={10}>
            {items.map((slot) => {
              const s = slot.screening
              const start = f.time(s.startsAt)
              const end = f.time(slot.endsAt)
              const seats = seatsLabel(s, t)
              const content = (
                <>
                  <Group justify="space-between" align="baseline" wrap="nowrap" gap={8}>
                    <Group gap={6} align="baseline" wrap="nowrap">
                      <Text fz={26} fw={800} lh={1.1} className="num">{start}</Text>
                      <Text size="sm" c="dark.2" className="num">–{end}</Text>
                      <FormatBadge format={s.format} />
                    </Group>
                    <Text size="sm" c="dark.0" fw={600} className="num">{t('movie.from', { price: f.money(s.basePriceCents) })}</Text>
                  </Group>
                  <Group justify="space-between" wrap="nowrap" gap={8}>
                    <Text size="sm" fw={650} truncate>
                      {slot.cinema.name} <Text span c="dark.2" fw={500} inherit>· {t('movie.hall')} {s.hallName}</Text>
                    </Text>
                    {slot === next && now !== null && (
                      <span className="next-pill">{t('schedule.next', { time: f.duration(slot.start - now) })}</span>
                    )}
                  </Group>
                  {!languageShared && (
                    <Text size="xs" c="dark.2">{audioOf(s.language, t)} · {subtitlesOf(s.subtitles, t)}</Text>
                  )}
                  <Group gap={10} wrap="nowrap">
                    <SeatMeter screening={s} h={5} style={{ flex: 1 }} />
                    <Text size="xs" className="num" c={almostFull(s) ? 'dark.0' : 'dark.1'} fw={almostFull(s) ? 700 : 500}>{seats}</Text>
                  </Group>
                </>
              )
              const label = [`${start}–${end}`, slot.cinema.name, `${t('movie.hall')} ${s.hallName}`, seats,
                t('movie.from', { price: f.money(s.basePriceCents) })].join(', ')
              return s.seatsFree === 0 || (now !== null && slot.start <= now)
                ? <div key={s.id} className="slot-card" data-full>{content}</div>
                : <Link key={s.id} to={`/screenings/${s.id}`} className="slot-card" aria-label={label}>{content}</Link>
            })}
          </SimpleGrid>
        </Stack>
      ))}
    </Stack>
  )
}

function SeatMeter({ screening, ...box }: { screening: ScreeningBrief } & BoxProps) {
  return (
    <Box className="seat-meter" aria-hidden="true" {...box}>
      <span style={{ width: `${occupancy(screening) * 100}%` }} />
    </Box>
  )
}

function TimelineSkeleton() {
  return (
    <div className="timeline">
      <div className="timeline-row timeline-axis"><span /><Skeleton h={12} w="60%" /></div>
      <div className="timeline-lanes">
        {['22%', '58%', '38%'].map((left) => (
          <div key={left} className="timeline-row timeline-lane">
            <Stack gap={8} justify="center"><Skeleton h={14} w={130} /><Skeleton h={12} w={150} /></Stack>
            <div className="timeline-track" style={{ height: LANE_PAD * 2 + ROW }}>
              <Skeleton h={ROW} w="17%" radius={10} style={{ position: 'absolute', top: LANE_PAD, left }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ListSkeleton() {
  return (
    <Stack gap={10}>
      <Skeleton h={14} w={90} />
      {[0, 1, 2].map((i) => <Skeleton key={i} h={104} radius={14} />)}
    </Stack>
  )
}

function seatsLabel(s: ScreeningBrief, t: TFunction) {
  if (s.seatsFree === 0) return t('schedule.soldOut')
  return almostFull(s) ? t('schedule.left', { count: s.seatsFree }) : t('schedule.free', { count: s.seatsFree })
}

function audioOf(code: string, t: TFunction) {
  return t('schedule.audio', { lang: t(`languages.${code}` as 'languages.en', { defaultValue: code.toUpperCase() }) })
}

function subtitlesOf(codes: string[], t: TFunction) {
  return codes.length > 0 ? t('schedule.subtitles', { langs: formatLanguages(codes) }) : t('schedule.noSubtitles')
}

const pad = (n: number) => String(n).padStart(2, '0')

// 24:00 reads better than 00:00 at the end of the day, past midnight it starts over
function hourLabel(minute: number) {
  const h = minute / 60
  return h === 24 ? '24:00' : `${pad(h % 24)}:00`
}

function clockLabel(minute: number) {
  return `${pad(Math.floor(minute / 60) % 24)}:${pad(minute % 60)}`
}
