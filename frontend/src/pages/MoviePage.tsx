import { Anchor, Box, Button, Grid, Group, Select, Stack, Text, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconArrowLeft, IconArrowRight, IconMapPin, IconPlayerPlay, IconTicket } from '@tabler/icons-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { catalogApi } from '../api/endpoints'
import type { MovieCard, MovieDetails, MovieLanguage } from '../api/types'
import { AgeBadge, Backdrop, DayPicker, FormatBadge, ImdbRating, LanguageLine, Poster, PosterRail } from '../components/bits'
import { EmptyState, ErrorState, PageLoader } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { tallinnToday, useFormat } from '../utils/format'
import { useAmbient } from '../utils/useAmbient'
import { NotFoundPage } from './NotFoundPage'
import { usePageMeta } from '../utils/usePageMeta'
import { usePrefetchFilm } from '../utils/usePrefetchFilm'

export function MoviePage() {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const id = Number(useParams().id)
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? tallinnToday()
  const cinemaId = params.get('cinema')

  const movie = useQuery({ queryKey: ['movie', id, lang], queryFn: () => catalogApi.movie(id) })
  const cinemas = useQuery({ queryKey: ['cinemas'], queryFn: catalogApi.cinemas, staleTime: Infinity })
  // switching day or cinema keeps the old showtimes up (faded) until the new ones arrive.
  // only for the same film though, another film's times must never stand in
  const days = useQuery({
    queryKey: ['movie-days', id, cinemaId],
    queryFn: () => catalogApi.movieDays(id, cinemaId),
    enabled: movie.isSuccess,
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
  })
  const schedule = useQuery({
    queryKey: ['movie-screenings', id, date, cinemaId],
    queryFn: () => catalogApi.movieScreenings(id, date, cinemaId),
    enabled: movie.isSuccess,
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === id ? prev : undefined),
  })
  useAmbient(movie.data?.accentColor)
  usePageMeta(movie.data?.title, movie.data?.description)

  // #schedule (Buy on the home banner) opens the page at the showtimes. next frame, so it lands after
  // the layout has done its scroll-to-top for the new page
  const { hash } = useLocation()
  useEffect(() => {
    if (!movie.isSuccess || hash !== '#schedule') return
    const frame = requestAnimationFrame(() => document.getElementById('schedule')?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [movie.isSuccess, hash])

  const setParam = (key: string, value: string | null) => setParams((prev) => {
    const next = new URLSearchParams(prev)
    if (value) next.set(key, value)
    else next.delete(key)
    return next
  }, { replace: true })

  if (movie.isPending) return <PageLoader />
  // old links to films that left the catalog get a proper 404, not a retry button
  if (movie.isError) {
    return movie.error instanceof ApiError && movie.error.status === 404
      ? <NotFoundPage />
      : <ErrorState error={movie.error} onRetry={() => movie.refetch()} />
  }
  const m = movie.data
  const counts = days.data ? Object.fromEntries(days.data.map((d) => [d.date, d.screenings])) : undefined
  // empty day -> offer the closest one that has something
  const nextDay = days.data?.find((d) => d.date > date && d.screenings > 0)?.date

  return (
    <Stack gap={56}>
      <MovieHero movie={m} date={date} />

      <Stack gap="md" id="schedule" className="film-schedule" style={{ scrollMarginTop: 88 }}>
        <Group justify="space-between" align="flex-end">
          <Title order={2} fz={28}>{t('movie.schedule')}</Title>
          <Select w={240} placeholder={t('home.allCinemas')} clearable value={cinemaId}
            classNames={{ input: 'glass-input' }}
            onChange={(v) => setParam('cinema', v)} aria-label={t('home.cinema')}
            data={(cinemas.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
        </Group>
        <DayPicker value={date} onChange={(d) => setParam('date', d)} counts={counts} />

        {schedule.isError && <ErrorState error={schedule.error} onRetry={() => schedule.refetch()} />}
        <div data-stale={schedule.isPlaceholderData || undefined}>
          {schedule.isPending ? <PageLoader /> : schedule.data?.length === 0 ? (
            <EmptyState title={t('movie.noScreenings')}>
              {nextDay && (
                <Button variant="default" rightSection={<IconArrowRight size={16} />} onClick={() => setParam('date', nextDay)}>
                  {f.plainDate(nextDay)}
                </Button>
              )}
            </EmptyState>
          ) : (
            <Stack gap="sm" mt={4}>
              {schedule.data?.map(({ cinema, screenings }) => (
                <div key={cinema.id} className="cinema-row">
                  <Stack gap={4}>
                    <Text fw={700} fz={17}>{cinema.name}</Text>
                    <Group gap={5} c="dark.2" wrap="nowrap">
                      <IconMapPin size={14} style={{ flexShrink: 0 }} />
                      <Text size="sm">{cinema.address}</Text>
                    </Group>
                  </Stack>
                  <div className="showtime-row">
                    {screenings.map((s) => (
                      <Link key={s.id} to={`/screenings/${s.id}`} className="showtime">
                        <Group justify="space-between" gap={4} wrap="nowrap">
                          <Text fw={800} fz={20} className="num">{f.time(s.startsAt)}</Text>
                          <FormatBadge format={s.format} />
                        </Group>
                        <Text size="xs" c="dark.1">{t('movie.hall')} {s.hallName}</Text>
                        <LanguageLine language={s.language} subtitles={s.subtitles} />
                        <Text size="xs" c="dark.0" fw={600} mt={4} className="num">
                          {t('movie.from', { price: f.money(s.basePriceCents) })}
                        </Text>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </Stack>
          )}
        </div>
      </Stack>

      <MoreFilms current={m} date={date} />
    </Stack>
  )
}

function MovieHero({ movie: m, date }: { movie: MovieDetails; date: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)') ?? false
  const year = m.releaseDate?.slice(0, 4)
  const originalLanguage = t(`languages.${m.originalLanguage as MovieLanguage}`, { defaultValue: m.originalLanguage })
  // OMDb has no trailers, so we search youtube instead of making up a link
  const trailer = m.trailerUrl
    ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(`${m.originalTitle} ${year ?? ''} trailer`)}`
  const toSchedule = () => document.getElementById('schedule')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })

  return (
    <section className="movie-hero" style={{ '--film': m.accentColor ?? undefined } as CSSProperties}>
      {m.posterUrl && <Backdrop className="hero-backdrop" src={m.posterUrl} />}

      <Anchor component={Link} to={`/?date=${date}`} size="sm" c="dark.1" fw={600}>
        <Group gap={6}><IconArrowLeft size={16} />{t('nav.home')}</Group>
      </Anchor>

      <Group align="flex-end" wrap="nowrap" gap={48} mt={28}>
        <Box w={{ base: 120, sm: 260 }} className="showcase-poster" style={{ flexShrink: 0 }}>
          <Poster url={m.posterUrl} title={m.title} radius={14} />
        </Box>
        <Stack gap={16} maw={680} style={{ minWidth: 0 }}>
          <Title order={1} className="title-xl" fz={{ base: 32, sm: 60 }} lh={1.02}>{m.title}</Title>
          {m.originalTitle !== m.title && <Text c="dark.1" mt={-8}>{m.originalTitle}</Text>}
          <Group gap={10} wrap="wrap">
            <AgeBadge rating={m.ageRating} size="md" />
            {m.imdbRating != null && <ImdbRating value={m.imdbRating} />}
            <Text size="sm" c="dark.0" fw={500}>
              {[f.duration(m.durationMin), year, m.genres.map((g) => t(`genres.${g}`)).join(', ')].filter(Boolean).join(' · ')}
            </Text>
          </Group>
          <Text c="dark.0" fz={17} lh={1.6} maw="62ch" visibleFrom="sm">{m.description}</Text>
          <Group gap="sm" mt={6}>
            <Button size="md" leftSection={<IconTicket size={18} />} onClick={toSchedule}>{t('home.buy')}</Button>
            <Button size="md" variant="default" className="glass-btn" component="a" href={trailer} target="_blank"
              rel="noreferrer" leftSection={<IconPlayerPlay size={16} />}>
              {t('movie.trailer')}
            </Button>
          </Group>
        </Stack>
      </Group>
      <Text c="dark.0" fz={15} lh={1.6} hiddenFrom="sm" mt="lg">{m.description}</Text>

      <Grid className="credits" gap="lg" mt={40}>
        {m.director && <Grid.Col span={{ base: 12, xs: 6, md: 3 }}><Fact label={t('movie.director')} value={m.director} /></Grid.Col>}
        {m.cast && <Grid.Col span={{ base: 12, xs: 6, md: 5 }}><Fact label={t('movie.cast')} value={m.cast} /></Grid.Col>}
        {m.releaseDate && (
          <Grid.Col span={{ base: 6, md: 2 }}><Fact label={t('movie.released')} value={f.plainDate(m.releaseDate)} /></Grid.Col>
        )}
        <Grid.Col span={{ base: 6, md: 2 }}><Fact label={t('movie.originalLanguage')} value={originalLanguage} /></Grid.Col>
      </Grid>
    </section>
  )
}

// other films that day, ones sharing a genre with this one go first
function MoreFilms({ current, date }: { current: MovieDetails; date: string }) {
  const { t } = useTranslation()
  const lang = useLang()
  const list = useQuery({
    queryKey: ['movies', lang, date, null, null, null, null, ''],
    queryFn: () => catalogApi.movies({ date }),
    placeholderData: keepPreviousData,
  })
  const shared = (genres: string[]) => genres.filter((g) => current.genres.includes(g as never)).length
  const others = (list.data ?? []).filter((m) => m.id !== current.id)
    .sort((a, b) => shared(b.genres) - shared(a.genres) || (b.imdbRating ?? 0) - (a.imdbRating ?? 0))
    .slice(0, 10)
  if (others.length === 0) return null

  return (
    <PosterRail heading={<Title order={2} fz={28}>{t('movie.more')}</Title>}>
      {others.map((m) => <MoreFilm key={m.id} movie={m} date={date} />)}
    </PosterRail>
  )
}

function MoreFilm({ movie: m, date }: { movie: MovieCard; date: string }) {
  const f = useFormat()
  const prefetch = usePrefetchFilm(m.id, date)
  return (
    <Link to={`/movies/${m.id}?date=${date}`} className="rail-item" {...prefetch}>
      <div className="poster-link"><Poster url={m.posterUrl} title={m.title} radius={10} /></div>
      <Text fw={650} fz={15} lh={1.3} lineClamp={2} mt={10}>{m.title}</Text>
      <Group gap={8} wrap="nowrap" mt={4}>
        {m.imdbRating != null && <ImdbRating value={m.imdbRating} />}
        <Text size="xs" c="dark.2">{f.duration(m.durationMin)}</Text>
      </Group>
    </Link>
  )
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Stack gap={4}>
      <Text size="xs" c="dark.2" fw={600}>{label}</Text>
      <Text size="sm" fw={600} c="dark.0" lh={1.5}>{value}</Text>
    </Stack>
  )
}

