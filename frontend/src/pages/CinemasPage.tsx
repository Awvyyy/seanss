import { Anchor, Button, Grid, Group, Skeleton, Stack, Text, Title } from '@mantine/core'
import { IconArrowRight, IconMapPin, IconRoute } from '@tabler/icons-react'
import { useQueries, useQuery } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { catalogApi } from '../api/endpoints'
import type { CinemaOverview, MovieCard } from '../api/types'
import { Poster, PosterRail, TimeButton } from '../components/bits'
import { ErrorState, PageLoader } from '../components/PageState'
import { useLang } from '../i18n/useLang'
import { addDays, tallinnToday } from '../utils/format'
import { useNow } from '../utils/useNow'
import { usePageMeta } from '../utils/usePageMeta'
import { usePrefetchFilm } from '../utils/usePrefetchFilm'

// every cinema as a plain section: who and where on the left, what is still on today on the right.
// the posters and times are the picture, no decoration on top
export function CinemasPage() {
  const { t } = useTranslation()
  usePageMeta(t('cinemas.title'))
  const lang = useLang()
  const today = tallinnToday()
  const cinemas = useQuery({ queryKey: ['cinemas'], queryFn: catalogApi.cinemas, staleTime: Infinity })
  // same key shape as the home page with a cinema filter, so jumping between them is instant
  const lineups = useQueries({
    queries: (cinemas.data ?? []).map((c) => ({
      queryKey: ['movies', lang, today, String(c.id), null, null, null, ''],
      queryFn: () => catalogApi.movies({ date: today, cinemaId: String(c.id) }),
    })),
  })

  if (cinemas.isPending) return <PageLoader />
  if (cinemas.isError) return <ErrorState error={cinemas.error} onRetry={() => cinemas.refetch()} />

  return (
    <Stack gap={16}>
      <Stack gap={6}>
        <Title order={1} className="title-xl" fz={{ base: 34, sm: 46 }}>{t('cinemas.title')}</Title>
        <Text c="dark.2">{t('cinemas.subtitle')}</Text>
      </Stack>
      <div>
        {cinemas.data.map((c, i) => <CinemaSection key={c.id} cinema={c} lineup={lineups[i]} />)}
      </div>
    </Stack>
  )
}

// films with a screening still ahead, the one starting soonest first
function upcoming(movies: MovieCard[] | undefined, now: number) {
  return (movies ?? [])
    .map((movie) => ({ movie, next: movie.showtimes.filter((s) => new Date(s.startsAt).getTime() > now) }))
    .filter((x) => x.next.length > 0)
    .sort((a, b) => a.next[0]!.startsAt.localeCompare(b.next[0]!.startsAt))
}

function CinemaSection({ cinema, lineup }: { cinema: CinemaOverview; lineup: UseQueryResult<MovieCard[]> | undefined }) {
  const { t } = useTranslation()
  const lang = useLang()
  const now = useNow(60_000)
  const id = String(cinema.id)
  const today = tallinnToday()
  const tomorrow = addDays(today, 1)
  const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cinema.address)}`
  const todays = upcoming(lineup?.data, now)
  // late at night today is done, so the rail moves on to tomorrow instead of going blank
  const todayOver = !!lineup?.isSuccess && todays.length === 0
  const nextDay = useQuery({
    queryKey: ['movies', lang, tomorrow, id, null, null, null, ''],
    queryFn: () => catalogApi.movies({ date: tomorrow, cinemaId: id }),
    enabled: todayOver,
  })
  const day = todayOver ? tomorrow : today
  const films = todayOver ? upcoming(nextDay.data, now) : todays
  const loading = !lineup || lineup.isPending || (todayOver && nextDay.isPending)

  return (
    <section className="cinema-section">
      <Grid gap={{ base: 24, md: 48 }}>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Stack gap={16}>
            <Title order={2} className="title-xl" fz={{ base: 28, sm: 34 }}>{cinema.name}</Title>
            <Stack gap={8}>
              <Group gap={6} wrap="nowrap" align="flex-start" c="dark.1">
                <IconMapPin size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <Text size="sm">{cinema.address} · {cinema.district}</Text>
              </Group>
              <Text size="sm" c="dark.1" className="num">
                {t('cinemas.halls', { count: cinema.hallCount })} · {t('cinemas.seats', { count: cinema.seatCount })}
                {' · '}<Text span c="gold.4" inherit>{t('cinemas.vip', { count: cinema.vipSeatCount })}</Text>
              </Text>
            </Stack>
            <Group gap="sm">
              <Button component={Link} to={`/?cinema=${id}`} variant="default" rightSection={<IconArrowRight size={16} />}>
                {t('cinemas.allShowtimes')}
              </Button>
              <Button component="a" href={directions} target="_blank" rel="noreferrer" variant="subtle" color="gray"
                c="dark.1" leftSection={<IconRoute size={16} />}>
                {t('cinemas.directions')}
              </Button>
            </Group>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 8 }}>
          {loading ? (
            <Group gap={20} wrap="nowrap" style={{ overflow: 'hidden' }}>
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} w={170} h={255} radius={10} style={{ flexShrink: 0 }} />)}
            </Group>
          ) : films.length === 0 ? (
            <Stack gap={6} className="cinema-empty">
              <Text c="dark.1">{t('cinemas.nothingToday')}</Text>
              <Anchor component={Link} to={`/?cinema=${id}&date=${tomorrow}`} c="dark.0" fw={600} size="sm"
                display="inline-flex" style={{ alignItems: 'center', gap: 6 }}>
                {t('cinemas.tomorrow')}
                <IconArrowRight size={15} aria-hidden="true" />
              </Anchor>
            </Stack>
          ) : (
            <PosterRail heading={todayOver ? (
              <Text fw={650} c="dark.1">
                {t('common.tomorrow')}<Text span c="dark.2" fw={400} inherit> · {t('cinemas.todayOver')}</Text>
              </Text>
            ) : <Text fw={650} c="dark.1">{t('cinemas.today')}</Text>}>
              {films.map(({ movie, next }) => <RailFilm key={movie.id} movie={movie} next={next} day={day} cinemaId={id} />)}
            </PosterRail>
          )}
        </Grid.Col>
      </Grid>
    </section>
  )
}

function RailFilm({ movie, next, day, cinemaId }: { movie: MovieCard; next: MovieCard['showtimes']; day: string; cinemaId: string }) {
  const prefetch = usePrefetchFilm(movie.id, day, cinemaId)
  return (
    <div className="rail-item">
      <Link to={`/movies/${movie.id}?date=${day}&cinema=${cinemaId}`} className="poster-link" aria-label={movie.title} {...prefetch}>
        <Poster url={movie.posterUrl} title={movie.title} radius={10} />
      </Link>
      <Text fw={650} fz={15} lh={1.3} lineClamp={2} mt={10}>{movie.title}</Text>
      <Group gap={6} mt={8}>
        {next.slice(0, 3).map((s) => (
          <TimeButton key={s.screeningId} to={`/screenings/${s.screeningId}`} iso={s.startsAt} format={s.format} />
        ))}
      </Group>
    </div>
  )
}
