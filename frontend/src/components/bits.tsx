import {
  ActionIcon, Badge, Box, Group, ScrollArea, Stack, Stepper, Text, Tooltip, UnstyledButton, VisuallyHidden,
} from '@mantine/core'
import { useReducedMotion } from '@mantine/hooks'
import { IconCalendar, IconChevronLeft, IconChevronRight, IconPhoto, IconStarFilled } from '@tabler/icons-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import type { BookingStatus, ScreeningFormat } from '../api/types'
import { addDays, audioOf, localeOf, subtitlesOf, tallinnToday, useFormat } from '../utils/format'
import { useImageReady } from '../utils/useImageReady'

const AGE_COLORS: Record<string, string> = {
  PERE: 'teal', L: 'teal', 'MS-6': 'teal', 'MS-12': 'blue', 'K-12': 'gold', 'K-14': 'orange', 'K-16': 'red', 'K-18': 'red',
}

export function AgeBadge({ rating, size = 'sm' }: { rating: string; size?: 'xs' | 'sm' | 'md' }) {
  return (
    <Badge color={AGE_COLORS[rating] ?? 'gray'} variant="outline" size={size} radius={4} fw={750}
      style={{ flexShrink: 0, letterSpacing: '0.02em' }}>
      {rating}
    </Badge>
  )
}

// the film's rating out of 10, gold star like everywhere else people see one
export function ImdbRating({ value }: { value: number }) {
  const { t } = useTranslation()
  return (
    <Group gap={4} wrap="nowrap" aria-label={`${t('movie.rating')} ${value.toFixed(1)}`}>
      <IconStarFilled size={13} color="var(--mantine-color-gold-5)" aria-hidden="true" />
      <Text span fz={13} fw={700} c="dark.0" className="num" aria-hidden="true">{value.toFixed(1)}</Text>
    </Group>
  )
}

export function FormatBadge({ format }: { format: ScreeningFormat }) {
  if (format !== 'THREE_D') return null
  return <Badge color="gold" variant="light" size="xs" radius={4} fw={800}>3D</Badge>
}

const STATUS_COLORS: Record<BookingStatus, string> = {
  PENDING: 'gold', PAID: 'teal', CANCELLED: 'gray', EXPIRED: 'gray', REFUNDED: 'blue',
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useTranslation()
  return <Badge color={STATUS_COLORS[status]} variant="light" radius="sm">{t(`status.${status}`)}</Badge>
}

export function LanguageLine({ language, subtitles }: { language: string; subtitles: string[] }) {
  const { t } = useTranslation()
  return <Text size="xs" c="dark.2">{audioOf(language, t)} · {subtitlesOf(subtitles, t)}</Text>
}

export function Poster({ url, title, radius = 10, className, eager }: {
  url: string | null; title: string; radius?: number; className?: string; eager?: boolean
}) {
  const [broken, setBroken] = useState(false)
  const image = useImageReady(url)
  if (!url || broken) {
    return (
      <Box className={`poster ${className ?? ''}`} style={{
        borderRadius: radius, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12,
        background: 'var(--mantine-color-dark-5)',
      }}>
        {/* no title yet (admin form) = a plain picture icon instead of text */}
        {title
          ? <Text fw={750} ta="center" c="dark.1">{title}</Text>
          : <IconPhoto size={32} stroke={1.5} color="var(--mantine-color-dark-3)" aria-hidden="true" />}
      </Box>
    )
  }
  // the empty frame shimmers until the picture is in (.poster[data-loading] in index.css)
  return <img ref={image.ref} className={`poster ${className ?? ''}`} style={{ borderRadius: radius }} src={url} alt={title}
    loading={eager ? 'eager' : 'lazy'} data-loading={image.ready ? undefined : true}
    onLoad={image.onLoad} onError={() => setBroken(true)} />
}

// a blurred poster behind a hero. it only shows once the picture is in, so the fade runs on the picture
// and not on an empty box that then pops
export function Backdrop({ src, className }: { src: string; className: string }) {
  const image = useImageReady(src)
  return <img ref={image.ref} className={className} src={src} alt="" aria-hidden="true"
    data-ready={image.ready || undefined} onLoad={image.onLoad} />
}

// sideways strip of posters. touch just swipes, mouse people get arrows next to the heading
export function PosterRail({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const measure = () => {
    const el = ref.current
    if (!el) return
    const start = el.scrollLeft <= 2
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2
    // bail out when nothing changed, otherwise the effect below would loop forever
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }
  useLayoutEffect(measure)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(measure)
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  const page = (dir: 1 | -1) => {
    const el = ref.current
    el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="nowrap">
        {heading}
        {!(edges.start && edges.end) && (
          <Group gap={8} visibleFrom="sm" wrap="nowrap">
            <ActionIcon variant="default" size="lg" radius="xl" aria-label={t('common.scrollLeft')}
              disabled={edges.start} onClick={() => page(-1)}>
              <IconChevronLeft size={18} />
            </ActionIcon>
            <ActionIcon variant="default" size="lg" radius="xl" aria-label={t('common.scrollRight')}
              disabled={edges.end} onClick={() => page(1)}>
              <IconChevronRight size={18} />
            </ActionIcon>
          </Group>
        )}
      </Group>
      <div ref={ref} className="poster-rail" onScroll={measure}>{children}</div>
    </Stack>
  )
}

// place = short cinema name printed under the time, so two 13:45s in different cinemas dont look like a bug
export function TimeButton({ to, iso, format, hint, place }: {
  to: string; iso: string; format?: ScreeningFormat; hint?: string; place?: string
}) {
  const f = useFormat()
  const button = (
    <Link to={to} className={place ? 'time-btn has-place' : 'time-btn'} aria-label={hint ? `${f.time(iso)}, ${hint}` : undefined}>
      <span className="time-line">
        {f.time(iso)}
        {format === 'THREE_D' && <span className="fmt">3D</span>}
      </span>
      {place && <span className="place">{place}</span>}
    </Link>
  )
  return hint && !place ? <Tooltip label={hint} withArrow openDelay={150}>{button}</Tooltip> : button
}

// counts (date -> screenings) adds little dots under each day and dims the empty ones. no counts = plain picker
// `more` adds a "More days" tile that opens that many days after the first `days`
export function DayPicker({ value, onChange, days = 7, more = 0, counts, todayOver }: {
  value: string; onChange: (ymd: string) => void; days?: number; more?: number; counts?: Record<string, number>
  todayOver?: boolean
}) {
  const { t } = useTranslation()
  const locale = localeOf()
  const today = tallinnToday()
  const [opened, setOpened] = useState(false)
  const firstMore = useRef<HTMLButtonElement>(null)
  // a link straight to a later day opens them too
  const expanded = more > 0 && (opened || value >= addDays(today, days))
  const list = Array.from({ length: days + (expanded ? more : 0) }, (_, i) => addDays(today, i))
  // a link to a day past the strip still gets its own (picked) tile, so the page always shows where you are
  if (value > list[list.length - 1]) list.push(value)
  // the dots only earn their place when days clearly differ (one or two screenings next to five).
  // four dots here and five there under every day is just noise. empty days have their own dashed look.
  // the row of dots stays, empty, so the tiles keep their height
  const busy = counts ? list.map((ymd) => Math.min(counts[ymd] ?? 0, 5)).filter((n) => n > 0) : []
  const dotsVary = busy.length > 1 && Math.max(...busy) - Math.min(...busy) >= 2
  const weekday = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short' })
  const month = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short' })
  const date = new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'short' })

  // a picked day half off the edge (phones, later days) scrolls into the strip. sideways only, the page stays put
  const viewport = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = viewport.current
    const tile = strip?.querySelector<HTMLElement>('[data-active]')
    if (!strip || !tile) return
    const box = strip.getBoundingClientRect()
    const at = tile.getBoundingClientRect()
    if (at.left < box.left) strip.scrollLeft -= box.left - at.left + 16
    else if (at.right > box.right) strip.scrollLeft += at.right - box.right + 16
  }, [value, list.length])

  const openMore = () => {
    setOpened(true)
    // the button goes away, keyboard focus moves on to the first new day
    requestAnimationFrame(() => firstMore.current?.focus())
  }

  return (
    <ScrollArea type="never" className="day-scroll" viewportRef={viewport}>
      <Group gap={8} pb={2} className="day-row">
        {list.map((ymd, i) => {
          const d = new Date(`${ymd}T12:00:00Z`)
          const active = ymd === value
          const top = i === 0 ? t('common.today') : i === 1 ? t('common.tomorrow') : weekday.format(d)
          const count = counts ? counts[ymd] ?? 0 : null
          const empty = (count === 0 || (i === 0 && !!todayOver)) && !active
          return (
            <UnstyledButton key={ymd} ref={i === days ? firstMore : undefined} onClick={() => onChange(ymd)}
              aria-pressed={active} className="day-tile" data-active={active || undefined} data-empty={empty || undefined}
              aria-label={count === null ? `${top}, ${date.format(d)}` : `${top}, ${date.format(d)}. ${t('movie.showsCount', { count })}`}>
              <Text fz={12} fw={600} c={active ? 'white' : 'dark.2'} tt="capitalize" lh={1.3}>{top}</Text>
              <span className="day-date">
                <Text span fz={23} fw={800} lh={1.15} className="num" c={active ? 'white' : empty ? 'dark.3' : 'dark.0'}>
                  {d.getUTCDate()}
                </Text>
                <Text span fz={12} fw={650} c={active ? 'white' : empty ? 'dark.3' : 'dark.2'}>{month.format(d)}</Text>
              </span>
              {count !== null && (
                <span className="day-dots" aria-hidden="true" data-active={active || undefined}>
                  {dotsVary && Array.from({ length: Math.min(count, 5) }, (_, k) => <span key={k} />)}
                </span>
              )}
            </UnstyledButton>
          )
        })}
        {more > 0 && !expanded && (
          <UnstyledButton className="day-tile day-more" onClick={openMore}>
            <IconCalendar size={20} stroke={1.8} aria-hidden="true" />
            <Text fz={12} fw={600} lh={1.3}>{t('schedule.moreDays')}</Text>
          </UnstyledButton>
        )}
      </Group>
    </ScrollArea>
  )
}

// mantine draws the steps as buttons that do nothing and never says which one you're on,
// so screen readers get one plain sentence instead and the drawing is hidden from them
export function PurchaseSteps({ active }: { active: 0 | 1 | 2 | 3 }) {
  const { t } = useTranslation()
  const names = [t('steps.seats'), t('steps.payment'), t('steps.ticket')]
  const step = Math.min(active, 2)
  return (
    <>
      <VisuallyHidden>{t('steps.current', { step: step + 1, name: names[step] })}</VisuallyHidden>
      <Stepper active={active} size="xs" color="red" iconSize={26} allowNextStepsSelect={false} maw={520} aria-hidden>
        {names.map((name) => <Stepper.Step key={name} label={name} />)}
      </Stepper>
    </>
  )
}
