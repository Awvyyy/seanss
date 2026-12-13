import { ActionIcon, Box, Button, Group, Skeleton, Stack, Text, Title, UnstyledButton } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconArrowRight, IconPlayerPause, IconPlayerPlay, IconTicket } from '@tabler/icons-react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, FocusEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { catalogApi } from '../api/endpoints'
import type { MovieCard } from '../api/types'
import { useLang } from '../i18n/useLang'
import { shortCinema, useFormat } from '../utils/format'
import { useAmbient } from '../utils/useAmbient'
import { usePrefetchFilm } from '../utils/usePrefetchFilm'
import { AgeBadge, ImdbRating, Poster, TimeButton } from './bits'

const SLIDE_MS = 5600

// the big rotating billboard on top of the home page. each film brings its own color with it.
// the timer is just the css fill animation of the active segment, so pausing it is free.
// it only stops for the pause button and for keyboard focus inside. pausing on hover (and on the focus a
// mouse click leaves behind) made the bar stop and go every time the mouse crossed the banner
export function Showcase({ movies, date, stale }: { movies: MovieCard[]; date: string; stale?: boolean }) {
  const { t } = useTranslation()
  const lang = useLang()
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)') ?? false
  const [index, setIndex] = useState(0)
  const [focused, setFocused] = useState(false)
  const [stopped, setStopped] = useState(false)

  const current = Math.min(index, movies.length - 1)
  const active = movies[current]
  const paused = focused || stopped
  useAmbient(active.accentColor)

  // every slide's description is fetched up front, so a slide never comes in with its text still on the way
  useQueries({
    queries: movies.map((m) => ({ queryKey: ['movie', m.id, lang], queryFn: () => catalogApi.movie(m.id) })),
  })

  // a backdrop only takes over once its picture is in. until then the one before stays lit,
  // so a slow picture never leaves the banner blank
  const [ready, setReady] = useState<ReadonlySet<number>>(() => new Set())
  const markReady = (id: number) => setReady((prev) => (prev.has(id) ? prev : new Set(prev).add(id)))
  const [lit, setLit] = useState<number | null>(null)
  if (ready.has(active.id) && lit !== active.id) setLit(active.id)

  // the very first picture is what the page waits on (LCP), so it comes in at once. the slow fade is for slide
  // changes only. two frames later, so the browser has painted it before the transition is switched back on
  const [first, setFirst] = useState(true)
  useEffect(() => {
    if (lit === null || !first) return
    let inner = 0
    const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setFirst(false)) })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [lit, first])

  const onFocus = (e: FocusEvent<HTMLElement>) => setFocused(e.target.matches(':focus-visible'))
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
  }

  return (
    <section className="billboard showcase" aria-roledescription="carousel" aria-label={t('home.featured')}
      style={{ '--film': active.accentColor ?? undefined } as CSSProperties}
      data-paused={paused || undefined} data-stale={stale || undefined} data-first={first || undefined}
      onFocus={onFocus} onBlur={onBlur}>
      {movies.map((m, i) => m.posterUrl && (
        <img key={m.id} className="backdrop" data-active={m.id === lit || undefined} src={m.posterUrl} alt=""
          aria-hidden="true" fetchPriority={i === 0 ? 'high' : undefined} onLoad={() => markReady(m.id)}
          ref={(el) => { if (el?.complete && el.naturalWidth > 0) markReady(m.id) }} />
      ))}

      <Slide key={active.id} movie={active} date={date} />

      {/* the carousel films as a deck: the current one in front, the next ones tucked in behind it.
          keyed by film, so on every slide change the same cards just move to their new spots */}
      <div className="poster-deck">
        {movies.map((m, i) => {
          const slot = deckSlot(i, current, movies.length)
          return (
            <div key={m.id} className="deck-card" data-slot={slot}>
              {slot === 'front' ? (
                <Link to={`/movies/${m.id}?date=${date}`} aria-label={m.title}>
                  <Poster url={m.posterUrl} title={m.title} radius={14} eager />
                </Link>
              ) : (
                // the segment buttons below already do this for keyboards, so this one is mouse only
                <UnstyledButton tabIndex={-1} aria-hidden="true" onClick={() => setIndex(i)} w="100%">
                  <Poster url={m.posterUrl} title={m.title} radius={14} eager />
                </UnstyledButton>
              )}
            </div>
          )
        })}
      </div>

      {movies.length > 1 && (
        <Group className="showcase-nav" gap={6} wrap="nowrap">
          {movies.map((m, i) => (
            <UnstyledButton key={m.id} className="seg" onClick={() => setIndex(i)}
              aria-label={t('home.slide', { title: m.title })} aria-current={i === current || undefined}>
              <span className="bar">
                {i === current && (reduceMotion
                  ? <span className="fill still" />
                  : <span className="fill" style={{ animationDuration: `${SLIDE_MS}ms` }}
                      onAnimationEnd={() => setIndex((current + 1) % movies.length)} />)}
              </span>
            </UnstyledButton>
          ))}
          {!reduceMotion && (
            <ActionIcon variant="subtle" color="gray" size="md" radius="xl" ml={4} onClick={() => setStopped((s) => !s)}
              aria-label={stopped ? t('home.play') : t('home.pause')}>
              {stopped ? <IconPlayerPlay size={14} /> : <IconPlayerPause size={14} />}
            </ActionIcon>
          )}
        </Group>
      )}
    </section>
  )
}

// where a card sits in the deck, counted from the film on screen now
function deckSlot(i: number, current: number, count: number) {
  const pos = (i - current + count) % count
  if (pos === 0) return 'front'
  // the one that just left flies out to the right
  if (count > 2 && pos === count - 1) return 'gone'
  if (pos === 1) return 'next'
  if (pos === 2) return 'later'
  return 'hidden'
}

function Slide({ movie, date }: { movie: MovieCard; date: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const details = useQuery({ queryKey: ['movie', movie.id, lang], queryFn: () => catalogApi.movie(movie.id) })
  const link = `/movies/${movie.id}?date=${date}`
  const prefetch = usePrefetchFilm(movie.id, date)

  // fixed height (.showcase .slide in index.css) so the banner never jumps between films.
  // everything keeps its size except the description, which gets whatever room is left. when the text
  // doesnt fit (a two-line title), it is cut at a whole line and that last line trails off to the right
  const copy = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<{ lines: number; lineHeight: number } | null>(null)
  const description = details.data?.description
  useLayoutEffect(() => {
    const el = copy.current
    const stack = el?.parentElement
    if (!el || !stack) return
    const measure = () => {
      // room = the stack minus everything else in it and the gaps between. only rendered children count:
      // mantine drops a <style> tag in there for the responsive title size, it takes no gap
      const gap = parseFloat(getComputedStyle(stack).rowGap) || 0
      const shown = [...stack.children].filter((c) => getComputedStyle(c).display !== 'none')
      const others = shown.filter((c) => c !== el).reduce((sum, c) => {
        const cs = getComputedStyle(c)
        return sum + (c as HTMLElement).offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom)
      }, 0)
      const room = stack.clientHeight - others - gap * (shown.length - 1)
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight)
      // scrollHeight is the full text even while we cap the height
      const next = el.scrollHeight <= room + 1 ? null : { lines: Math.max(1, Math.floor(room / lineHeight)), lineHeight }
      setFit((prev) => (prev?.lines === next?.lines && prev?.lineHeight === next?.lineHeight ? prev : next))
    }
    measure()
    document.fonts?.ready.then(measure)
    const observer = new ResizeObserver(measure)
    observer.observe(stack)
    return () => observer.disconnect()
  }, [description])

  return (
    <Group className="slide" align="flex-end" justify="space-between" wrap="nowrap" gap={40}
      p={{ base: 24, sm: 44 }} pb={64} {...prefetch}>
      <Stack gap={12} maw={600} h="100%" justify="flex-end" className="slide-stack" style={{ flex: 1, minWidth: 0 }}>
        <Group gap={10} wrap="nowrap">
          <AgeBadge rating={movie.ageRating} size="md" />
          {movie.imdbRating != null && <ImdbRating value={movie.imdbRating} />}
          <Text size="sm" c="dark.1" truncate>
            {f.duration(movie.durationMin)} · {movie.genres.map((g) => t(`genres.${g}`)).join(', ')}
          </Text>
        </Group>
        <Title order={2} className="title-xl" fz={{ base: 36, sm: 54 }} lineClamp={2}>{movie.title}</Title>
        <Text ref={copy} component="div" c="dark.1" fz={16} lh={1.55} className="slide-copy"
          data-clipped={fit ? true : undefined}
          style={fit ? { height: fit.lines * fit.lineHeight, '--lh': `${fit.lineHeight}px` } as CSSProperties : undefined}>
          {description ?? (details.isPending && <CopySkeleton />)}
        </Text>
        <Stack gap={8} mt={4}>
          <Text size="xs" c="dark.2" fw={600}>{t('home.nextShows')}</Text>
          <Group gap={8}>
            {movie.showtimes.slice(0, 5).map((s) => (
              <TimeButton key={s.screeningId} to={`/screenings/${s.screeningId}`} iso={s.startsAt} format={s.format}
                hint={s.cinemaName} place={shortCinema(s.cinemaName)} />
            ))}
          </Group>
        </Stack>
        <Group mt={8} gap="sm" wrap="nowrap" className="slide-actions">
          {/* buy goes straight to the showtimes, read more to the top of the film page */}
          <Button size="md" component={Link} to={`${link}#schedule`} leftSection={<IconTicket size={18} />}>
            {t('home.buy')}
          </Button>
          <Button size="md" variant="default" className="glass-btn" component={Link} to={link}
            rightSection={<IconArrowRight size={16} />}>
            {t('home.readMore')}
          </Button>
        </Group>
      </Stack>
    </Group>
  )
}

// three text lines' worth, so everything already sits where it will be once the description lands
function CopySkeleton() {
  return (
    <div aria-hidden="true">
      {['100%', '94%', '60%'].map((w) => <Box key={w} py={6}><Skeleton h={12.8} w={w} radius="xl" /></Box>)}
    </div>
  )
}

// the billboard's own box while the day's films are on their way, so nothing under it jumps when it lands
export function ShowcaseSkeleton() {
  return (
    <section className="billboard showcase" aria-hidden="true">
      <Group className="slide" align="flex-end" wrap="nowrap" p={{ base: 24, sm: 44 }} pb={64}>
        <Stack gap={14} maw={600} style={{ flex: 1, minWidth: 0 }}>
          <Skeleton h={22} w={180} radius="sm" />
          <Skeleton h={50} w="72%" radius="md" />
          <CopySkeleton />
          <Group gap={8} mt={6} wrap="nowrap">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} h={46} w={68} radius="md" />)}
          </Group>
          <Group gap="sm" mt={8} wrap="nowrap">
            <Skeleton h={42} w={150} radius="md" />
            <Skeleton h={42} w={140} radius="md" />
          </Group>
        </Stack>
      </Group>
      <div className="poster-deck">
        <Skeleton h="100%" radius={14} />
      </div>
    </section>
  )
}
