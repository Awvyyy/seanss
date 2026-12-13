import { Anchor, Button, Grid, Group, Select, SimpleGrid, Skeleton, Stack, Text, TextInput, Title } from '@mantine/core'
import { useDebouncedCallback } from '@mantine/hooks'
import { IconMoon, IconSearch } from '@tabler/icons-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { catalogApi } from '../api/endpoints'
import { GENRES } from '../api/types'
import type { Genre, MovieCard, ScreeningFormat } from '../api/types'
import { AgeBadge, DayPicker, ImdbRating, Poster, TimeButton } from '../components/bits'
import { Showcase, ShowcaseSkeleton } from '../components/Showcase'
import { EmptyState, ErrorState } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { addDays, shortCinema, tallinnToday, useFormat } from '../utils/format'
import { usePageMeta } from '../utils/usePageMeta'
import { usePrefetchFilm } from '../utils/usePrefetchFilm'

export function HomePage() {
  const { t } = useTranslation()
  usePageMeta()
  const lang = useLang()
  const [params, setParams] = useSearchParams()

  const today = tallinnToday()
  const tomorrow = addDays(today, 1)
  const picked = params.get('date')
  // today with no filters. once its last show has started there is nothing left to book,
  // so tomorrow becomes the default day
  const todays = useQuery({
    queryKey: ['movies', lang, today, null, null, null, null, ''],
    queryFn: () => catalogApi.movies({ date: today }),
  })
  const todayOver = todays.isSuccess && todays.data.length === 0
  const defaultDate = todayOver ? tomorrow : today
  const date = picked ?? defaultDate
  const showingTomorrow = !picked && todayOver
  const cinemaId = params.get('cinema')
  const genre = params.get('genre') as Genre | null
  const language = params.get('lang')
  const format = params.get('format') as ScreeningFormat | null
  const q = params.get('q') ?? ''
  const [search, setSearch] = useState(q)

  const update = (key: string, value: string | null) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })
  }

  // typing updates the input right away, but the url (and the api call) only after a short pause
  const updateSearch = useDebouncedCallback((value: string) => update('q', value.trim() || null), 300)

  const cinemas = useQuery({ queryKey: ['cinemas'], queryFn: catalogApi.cinemas, staleTime: Infinity })
  const movies = useQuery({
    queryKey: ['movies', lang, date, cinemaId, genre, language, format, q],
    queryFn: () => catalogApi.movies({ date, cinemaId, genre, language, format, q }),
    placeholderData: keepPreviousData,
  })
  // the billboard always shows the whole day, filters only narrow the grid below it.
  // with no filters this is the exact same query as above, react-query shares it.
  // switching days keeps the old billboard up (faded) until the new one is ready, it never drops out
  const daily = useQuery({
    queryKey: ['movies', lang, date, null, null, null, null, ''],
    queryFn: () => catalogApi.movies({ date }),
    placeholderData: keepPreviousData,
  })

  const pickDay = (d: string) => update('date', d === defaultDate ? null : d)

  const hasFilters = !!(cinemaId || genre || language || format || q)
  const list = movies.data ?? []
  // an empty list left over from the previous day or filter is not an answer yet
  const loading = movies.isPending || (movies.isPlaceholderData && list.length === 0)
  // billboard = the five films with the most screenings that day, best rated first
  const featured = [...(daily.data ?? [])].filter((m) => m.posterUrl)
    .sort((a, b) => b.screeningCount - a.screeningCount || (b.imdbRating ?? 0) - (a.imdbRating ?? 0)).slice(0, 5)
    .sort((a, b) => (b.imdbRating ?? 0) - (a.imdbRating ?? 0))
  const billboardLoading = daily.isPending || (daily.isPlaceholderData && featured.length === 0)
  const dayIsOver = !loading && !hasFilters && list.length === 0 && date === today

  return (
    <Stack gap={40}>
      {/* keyed by the films, so a new lineup starts from its first slide but the same one just stays put */}
      {billboardLoading ? <ShowcaseSkeleton /> : featured.length > 0 && (
        <Showcase key={featured.map((m) => m.id).join()} movies={featured} date={date} stale={daily.isPlaceholderData} />
      )}

      <Stack gap="md">
        <Group justify="space-between" align="flex-end" gap="xs">
          <Title order={1} fz={30}>{t('home.title')}</Title>
          {showingTomorrow ? (
            <Group gap={6} c="dark.1" wrap="nowrap">
              <IconMoon size={15} style={{ flexShrink: 0 }} />
              <Text size="sm">{t('home.showingTomorrow')}</Text>
            </Group>
          ) : (
            <Text c="dark.2" size="sm">{t('home.subtitle')}</Text>
          )}
        </Group>
        <DayPicker value={date} onChange={pickDay} todayOver={todayOver} />
        <Grid gap="sm">
          <Grid.Col span={{ base: 12, md: 4 }}>
            <TextInput leftSection={<IconSearch size={16} />} placeholder={t('home.search')} aria-label={t('home.search')} value={search}
              onChange={(e) => {
                setSearch(e.currentTarget.value)
                updateSearch(e.currentTarget.value)
              }} />
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <Select placeholder={t('home.allCinemas')} aria-label={t('home.cinema')} clearable value={cinemaId} onChange={(v) => update('cinema', v)}
              data={(cinemas.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <Select placeholder={t('home.allGenres')} aria-label={t('home.genre')} clearable value={genre} onChange={(v) => update('genre', v)}
              data={GENRES.map((g) => ({ value: g, label: t(`genres.${g}`) }))} />
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <Select placeholder={t('home.anyLanguage')} aria-label={t('home.language')} clearable value={language} onChange={(v) => update('lang', v)}
              data={(['et', 'en', 'ru'] as const).map((l) => ({ value: l, label: t(`languages.${l}`) }))} />
          </Grid.Col>
          <Grid.Col span={{ base: 6, md: 2 }}>
            <Select placeholder={t('home.anyFormat')} aria-label={t('home.format')} clearable value={format} onChange={(v) => update('format', v)}
              data={[{ value: 'TWO_D', label: '2D' }, { value: 'THREE_D', label: '3D' }]} />
          </Grid.Col>
        </Grid>
      </Stack>

      {movies.isError && <ErrorState error={movies.error} onRetry={() => movies.refetch()} />}

      {loading ? (
        <MovieGrid>
          {Array.from({ length: 10 }, (_, i) => (
            <Stack key={i} gap={10}>
              <Skeleton radius={10} style={{ aspectRatio: '2 / 3' }} />
              <Skeleton height={16} width="80%" />
              <Skeleton height={30} width="60%" />
            </Stack>
          ))}
        </MovieGrid>
      ) : dayIsOver ? (
        <EmptyState title={t('home.todayDone')}>
          <IconMoon size={34} color="var(--mantine-color-dark-3)" />
          <Text c="dark.2" ta="center" maw={420}>{t('home.todayDoneText')}</Text>
          <Button onClick={() => pickDay(tomorrow)}>{t('home.seeTomorrow')}</Button>
        </EmptyState>
      ) : list.length > 0 ? (
        <div data-stale={movies.isPlaceholderData || undefined}>
          <MovieGrid>
            {list.map((m) => <MovieTile key={m.id} movie={m} date={date} showPlace={!cinemaId} />)}
          </MovieGrid>
        </div>
      ) : (
        !movies.isError && (
          <EmptyState title={t('home.empty')}>
            {hasFilters && (
              <Button variant="default" onClick={() => { setSearch(''); setParams(date === today ? {} : { date }) }}>
                {t('home.reset')}
              </Button>
            )}
          </EmptyState>
        )
      )}
    </Stack>
  )
}

function MovieGrid({ children }: { children: ReactNode }) {
  return <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5 }} spacing={{ base: 'md', md: 28 }} verticalSpacing={36}>{children}</SimpleGrid>
}

// showPlace is off when one cinema is already picked in the filter, the label would just repeat itself
function MovieTile({ movie, date, showPlace }: { movie: MovieCard; date: string; showPlace: boolean }) {
  const { t } = useTranslation()
  const f = useFormat()
  const link = `/movies/${movie.id}?date=${date}`
  const extra = movie.screeningCount - movie.showtimes.length
  const prefetch = usePrefetchFilm(movie.id, date)

  return (
    <article className="movie-card" {...prefetch}>
      <Link to={link} className="poster-link" aria-label={movie.title}>
        <Poster url={movie.posterUrl} title={movie.title} radius={0} />
      </Link>
      <Stack gap={4}>
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap={8}>
          <Anchor component={Link} to={link} fw={700} fz={16} lh={1.3} lineClamp={2} c="dark.0" underline="hover">
            {movie.title}
          </Anchor>
          <AgeBadge rating={movie.ageRating} size="xs" />
        </Group>
        <Group gap={8} wrap="nowrap">
          {movie.imdbRating != null && <ImdbRating value={movie.imdbRating} />}
          <Text size="xs" c="dark.2" lineClamp={1}>
            {f.duration(movie.durationMin)} · {movie.genres.map((g) => t(`genres.${g}`)).join(', ')}
          </Text>
        </Group>
      </Stack>
      <Group gap={6}>
        {movie.showtimes.slice(0, 6).map((s) => (
          <TimeButton key={s.screeningId} to={`/screenings/${s.screeningId}`} iso={s.startsAt} format={s.format}
            hint={s.cinemaName} place={showPlace ? shortCinema(s.cinemaName) : undefined} />
        ))}
        {extra > 0 && (
          <Anchor component={Link} to={link} size="sm" c="dark.1" fw={600}>+{extra}</Anchor>
        )}
      </Group>
    </article>
  )
}
