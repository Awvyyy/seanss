import '@mantine/dates/styles.css'
import {
  Anchor, Box, Button, Card, Grid, Group, MultiSelect, NumberInput, Select, Stack, Switch, Tabs, Text, Textarea,
  TextInput, Title,
} from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { IconArrowLeft, IconDownload, IconMovie } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { adminApi } from '../../api/endpoints'
import { AGE_RATINGS, GENRES, MOVIE_LANGUAGES } from '../../api/types'
import type { AdminMovie, Genre, MovieForm, MovieLanguage, OmdbMovie } from '../../api/types'
import { Poster } from '../../components/bits'
import { ErrorState, PageLoader } from '../../components/PageState'
import { LANGUAGES } from '../../i18n'
import type { Lang } from '../../i18n'
import { notifyError, notifySuccess } from '../../utils/errors'

interface FormValues {
  originalTitle: string
  durationMin: number | string
  ageRating: string
  releaseDate: string | null
  posterUrl: string
  trailerUrl: string
  originalLanguage: string
  active: boolean
  genres: Genre[]
  imdbId: string
  imdbRating: number | string
  director: string
  castNames: string
  translations: Record<Lang, { title: string; description: string }>
}

const empty: FormValues = {
  originalTitle: '',
  // no guessed runtime or age rating: an unchecked default would go live as if someone had picked it
  durationMin: '',
  ageRating: '',
  releaseDate: null,
  posterUrl: '',
  trailerUrl: '',
  originalLanguage: 'en',
  active: true,
  genres: [],
  imdbId: '',
  imdbRating: '',
  director: '',
  castNames: '',
  translations: { et: { title: '', description: '' }, en: { title: '', description: '' }, ru: { title: '', description: '' } },
}

function fromMovie(m: AdminMovie): FormValues {
  const tr = (lang: Lang) => ({ title: m.translations[lang]?.title ?? '', description: m.translations[lang]?.description ?? '' })
  return {
    originalTitle: m.originalTitle,
    durationMin: m.durationMin,
    ageRating: m.ageRating,
    releaseDate: m.releaseDate,
    posterUrl: m.posterUrl ?? '',
    trailerUrl: m.trailerUrl ?? '',
    originalLanguage: m.originalLanguage,
    active: m.active,
    genres: m.genres,
    imdbId: m.imdbId ?? '',
    imdbRating: m.imdbRating ?? '',
    director: m.director ?? '',
    castNames: m.castNames ?? '',
    translations: { et: tr('et'), en: tr('en'), ru: tr('ru') },
  }
}

function toPayload(v: FormValues): MovieForm {
  // empty language tabs just get skipped, backend falls back to english for those
  const translations: MovieForm['translations'] = {}
  for (const lang of LANGUAGES) {
    const { title, description } = v.translations[lang]
    if (title.trim() && description.trim()) translations[lang] = { title: title.trim(), description: description.trim() }
  }
  return {
    originalTitle: v.originalTitle.trim(),
    durationMin: Number(v.durationMin),
    ageRating: v.ageRating,
    releaseDate: v.releaseDate || null,
    posterUrl: v.posterUrl.trim(),
    trailerUrl: v.trailerUrl.trim(),
    originalLanguage: v.originalLanguage,
    active: v.active,
    genres: v.genres,
    translations,
    imdbId: v.imdbId.trim(),
    imdbRating: v.imdbRating === '' ? null : Number(v.imdbRating),
    director: v.director.trim(),
    castNames: v.castNames.trim(),
  }
}

export function AdminMovieFormPage() {
  const { id } = useParams()
  const movieId = id ? Number(id) : null
  const movie = useQuery({ queryKey: ['admin-movie', movieId], queryFn: () => adminApi.movie(movieId!), enabled: movieId !== null })

  if (movieId && movie.isPending) return <PageLoader />
  if (movie.isError) return <ErrorState error={movie.error} onRetry={() => movie.refetch()} />
  return <MovieEditor key={movieId ?? 'new'} movieId={movieId} initial={movie.data ? fromMovie(movie.data) : empty} />
}

function MovieEditor({ movieId, initial }: { movieId: number | null; initial: FormValues }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const form = useForm<FormValues>({
    initialValues: initial,
    validate: {
      originalTitle: (v) => (v.trim() ? null : t('auth.required')),
      durationMin: (v) => (Number(v) >= 1 && Number(v) <= 600 ? null : '1–600'),
      ageRating: (v) => (v ? null : t('auth.required')),
      genres: (v) => (v.length > 0 ? null : t('auth.required')),
      translations: {
        en: {
          title: (v) => (v.trim() ? null : t('auth.required')),
          description: (v) => (v.trim() ? null : t('auth.required')),
        },
      },
    },
  })

  const save = useMutation({
    mutationFn: (payload: MovieForm) => (movieId ? adminApi.updateMovie(movieId, payload) : adminApi.createMovie(payload)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-movies'] })
      queryClient.invalidateQueries({ queryKey: ['admin-movie', movieId] })
      queryClient.invalidateQueries({ queryKey: ['movies'] })
      notifySuccess(t('admin.movieSaved'))
      navigate('/admin/movies')
    },
    onError: (err) => {
      if (err instanceof ApiError && err.fieldErrors) form.setErrors(err.fieldErrors)
      notifyError(err)
    },
  })

  const v = form.values

  // OMDb only knows english, so et/ru stay as they are and the admin fills them in after
  const fillFromOmdb = (m: OmdbMovie) => {
    form.setValues({
      originalTitle: m.originalTitle,
      ...(m.durationMin ? { durationMin: m.durationMin } : {}),
      ageRating: m.ageRating,
      releaseDate: m.releaseDate,
      posterUrl: m.posterUrl ?? '',
      ...(MOVIE_LANGUAGES.includes(m.originalLanguage as MovieLanguage) ? { originalLanguage: m.originalLanguage } : {}),
      ...(m.genres.length > 0 ? { genres: m.genres } : {}),
      imdbId: m.imdbId,
      imdbRating: m.imdbRating ?? '',
      director: m.director ?? '',
      castNames: m.castNames ?? '',
      // a film being edited keeps its own titles and texts, OMDb only fills the facts
      translations: movieId ? v.translations : { ...v.translations, en: { title: m.originalTitle, description: m.plot ?? '' } },
    })
    notifySuccess(t('admin.omdbFilled', { rating: m.usRating ?? '–' }))
  }
  // on a saved film the import overwrites what's there, so it asks first
  const onOmdb = (m: OmdbMovie) => (!movieId ? fillFromOmdb(m) : modals.openConfirmModal({
    title: t('admin.omdbReplaceTitle'),
    children: <Text size="sm">{t('admin.omdbReplaceText')}</Text>,
    labels: { confirm: t('admin.omdbReplace'), cancel: t('common.cancel') },
    onConfirm: () => fillFromOmdb(m),
  }))

  return (
    <form onSubmit={form.onSubmit((values) => save.mutate(toPayload(values)))}>
      <Stack gap="lg">
        <Group justify="space-between">
          <Title order={2}>{movieId ? t('admin.editMovie') : t('admin.newMovie')}</Title>
          <Anchor component={Link} to="/admin/movies" size="sm" display="inline-flex" style={{ alignItems: 'center', gap: 6 }}>
            <IconArrowLeft size={15} aria-hidden="true" />{t('common.back')}
          </Anchor>
        </Group>

        <OmdbImport onFound={onOmdb} />

        <Grid gap="lg">
          <Grid.Col span={{ base: 12, md: 8 }}>
            <Card padding="lg">
              <Stack>
                <TextInput label={t('admin.originalTitle')} withAsterisk {...form.getInputProps('originalTitle')} />
                <Group grow align="flex-start">
                  <NumberInput label={t('admin.durationMin')} min={1} max={600} withAsterisk {...form.getInputProps('durationMin')} />
                  <Select label={t('admin.ageRating')} data={[...AGE_RATINGS]} allowDeselect={false} withAsterisk
                    placeholder={t('admin.pickRating')} {...form.getInputProps('ageRating')} />
                </Group>
                <Group grow align="flex-start">
                  <DateInput label={t('admin.releaseDate')} valueFormat="DD.MM.YYYY" clearable
                    clearButtonProps={{ 'aria-label': t('common.clear'), style: { width: 28, height: 28 } }} {...form.getInputProps('releaseDate')} />
                  <Select label={t('admin.originalLanguage')} allowDeselect={false} searchable
                    data={MOVIE_LANGUAGES.map((l) => ({ value: l, label: `${l.toUpperCase()} · ${t(`languages.${l}`)}` }))}
                    {...form.getInputProps('originalLanguage')} />
                </Group>
                <MultiSelect label={t('admin.genres')} withAsterisk searchable
                  data={GENRES.map((g) => ({ value: g, label: t(`genres.${g}`) }))} {...form.getInputProps('genres')} />
                <TextInput label={t('admin.trailerUrl')} placeholder="https://..." {...form.getInputProps('trailerUrl')} />
                <Group grow align="flex-start">
                  <TextInput label={t('admin.imdbId')} placeholder="tt1234567" {...form.getInputProps('imdbId')} />
                  <NumberInput label={t('admin.imdbRating')} min={0} max={10} step={0.1} decimalScale={1}
                    {...form.getInputProps('imdbRating')} />
                </Group>
                <TextInput label={t('admin.director')} {...form.getInputProps('director')} />
                <TextInput label={t('admin.castNames')} {...form.getInputProps('castNames')} />
                <Switch label={t('admin.active')} {...form.getInputProps('active', { type: 'checkbox' })} />
              </Stack>
            </Card>
          </Grid.Col>

          <Grid.Col span={{ base: 12, md: 4 }}>
            <Card padding="lg">
              <Stack>
                <Text fw={600}>{t('admin.poster')}</Text>
                <Box maw={200} mx="auto" w="100%">
                  <Poster url={v.posterUrl.trim() || null} title={v.translations.en.title || v.originalTitle} />
                </Box>
                <TextInput label={t('admin.posterUrl')} placeholder="https://..." {...form.getInputProps('posterUrl')} />
              </Stack>
            </Card>
          </Grid.Col>
        </Grid>

        <Card padding="lg">
          <Stack gap="xs">
            <Title order={3} fz={17}>{t('admin.translations')}</Title>
            <Text size="sm" c="dimmed">{t('admin.enRequired')}</Text>
            <Tabs defaultValue="en">
              <Tabs.List>
                {LANGUAGES.map((lang) => (
                  <Tabs.Tab key={lang} value={lang} c={lang === 'en' && form.errors['translations.en.title'] ? 'red' : undefined}>
                    {lang.toUpperCase()}{lang === 'en' ? ' *' : ''}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              {LANGUAGES.map((lang) => (
                <Tabs.Panel key={lang} value={lang} pt="md">
                  <Stack>
                    <TextInput label={t('admin.titleField')} {...form.getInputProps(`translations.${lang}.title`)} />
                    <Textarea label={t('admin.description')} autosize minRows={4}
                      {...form.getInputProps(`translations.${lang}.description`)} />
                  </Stack>
                </Tabs.Panel>
              ))}
            </Tabs>
          </Stack>
        </Card>

        <Group justify="flex-end">
          <Button variant="default" component={Link} to="/admin/movies">{t('common.cancel')}</Button>
          <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
        </Group>
      </Stack>
    </form>
  )
}

function OmdbImport({ onFound }: { onFound: (m: OmdbMovie) => void }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const lookup = useMutation({ mutationFn: (q: string) => adminApi.omdb(q), onSuccess: onFound, onError: notifyError })
  const run = () => { if (query.trim()) lookup.mutate(query.trim()) }

  return (
    <Card padding="lg">
      <Stack gap="xs">
        <Group gap={8}>
          <IconMovie size={18} stroke={1.8} />
          <Text fw={600}>{t('admin.omdbTitle')}</Text>
        </Group>
        <Group align="flex-end" wrap="nowrap" gap="sm">
          <TextInput style={{ flex: 1 }} placeholder={t('admin.omdbHint')} aria-label={t('admin.omdbHint')} value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            // enter would submit the whole movie form otherwise
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); run() } }} />
          <Button variant="light" leftSection={<IconDownload size={16} />} loading={lookup.isPending}
            disabled={!query.trim()} onClick={run}>
            {t('admin.omdbButton')}
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
