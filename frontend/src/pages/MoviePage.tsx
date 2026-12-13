import { Anchor, Box, Button, Grid, Group, Stack, Text, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconArrowLeft, IconPlayerPlay, IconTicket } from '@tabler/icons-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { catalogApi } from '../api/endpoints'
import type { MovieCard, MovieDetails, MovieLanguage } from '../api/types'
import { AgeBadge, Backdrop, ImdbRating, Poster, PosterRail } from '../components/bits'
import { FilmSchedule } from '../components/FilmSchedule'
import { ErrorState, PageLoader } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { tallinnToday, useFormat } from '../utils/format'
import { useAmbient } from '../utils/useAmbient'
import { NotFoundPage } from './NotFoundPage'
import { usePageMeta } from '../utils/usePageMeta'
import { usePrefetchFilm } from '../utils/usePrefetchFilm'

export function MoviePage() {
  const lang = useLang()
  const id = Number(useParams().id)
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? tallinnToday()
  const cinemaId = params.get('cinema')

  const movie = useQuery({ queryKey: ['movie', id, lang], queryFn: () => catalogApi.movie(id) })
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

  return (
    <Stack gap={48}>
      <MovieHero movie={m} date={date} />
      <FilmSchedule movie={m} date={date} cinemaId={cinemaId}
        onDate={(d) => setParam('date', d)} onCinema={(c) => setParam('cinema', c)} />
      <FilmFacts movie={m} />
      <MoreFilms current={m} date={date} cinemaId={cinemaId} />
    </Stack>
  )
}

function MovieHero({ movie: m, date }: { movie: MovieDetails; date: string }) {
  const { t } = useTranslation()
  const f = useFormat()
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)') ?? false
  const year = m.releaseDate?.slice(0, 4)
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
    </section>
  )
}

// director, cast and the rest: worth knowing, not what you came for, so it waits under the showtimes
function FilmFacts({ movie: m }: { movie: MovieDetails }) {
  const { t } = useTranslation()
  const f = useFormat()
  const originalLanguage = t(`languages.${m.originalLanguage as MovieLanguage}`, { defaultValue: m.originalLanguage })
  return (
    <Grid className="film-facts" gap="lg">
      {m.director && <Grid.Col span={{ base: 12, xs: 6, md: 3 }}><Fact label={t('movie.director')} value={m.director} /></Grid.Col>}
      {m.cast && <Grid.Col span={{ base: 12, xs: 6, md: 5 }}><Fact label={t('movie.cast')} value={m.cast} /></Grid.Col>}
      {m.releaseDate && (
        <Grid.Col span={{ base: 6, md: 2 }}><Fact label={t('movie.released')} value={f.plainDate(m.releaseDate)} /></Grid.Col>
      )}
      <Grid.Col span={{ base: 6, md: 2 }}><Fact label={t('movie.originalLanguage')} value={originalLanguage} /></Grid.Col>
    </Grid>
  )
}

// other films that day, ones sharing a genre with this one go first
function MoreFilms({ current, date, cinemaId }: { current: MovieDetails; date: string; cinemaId: string | null }) {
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
      {others.map((m) => <MoreFilm key={m.id} movie={m} date={date} cinemaId={cinemaId} />)}
    </PosterRail>
  )
}

// the picked cinema comes along, the next film opens on the same day at the same place
function MoreFilm({ movie: m, date, cinemaId }: { movie: MovieCard; date: string; cinemaId: string | null }) {
  const f = useFormat()
  const prefetch = usePrefetchFilm(m.id, date)
  return (
    <Link to={`/movies/${m.id}?date=${date}${cinemaId ? `&cinema=${cinemaId}` : ''}`} className="rail-item" {...prefetch}>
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

