import '@mantine/dates/styles.css'
import {
  ActionIcon, Badge, Button, Group, Modal, MultiSelect, NumberInput, Progress, SegmentedControl, Select, SimpleGrid,
  Stack, Table, Text, Tooltip,
} from '@mantine/core'
import { DateInput, DateTimePicker } from '@mantine/dates'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminApi, catalogApi } from '../../api/endpoints'
import { MOVIE_LANGUAGES } from '../../api/types'
import type { AdminHall, AdminMovie, AdminScreening, ScreeningFormat } from '../../api/types'
import { FormatBadge } from '../../components/bits'
import { EmptyState, ErrorState, PageLoader } from '../../components/PageState'
import { useLang } from '../../i18n/useLang'
import { errorCode, errorMessage, notifyError, notifySuccess } from '../../utils/errors'
import { formatLanguages, tallinnToday, useFormat } from '../../utils/format'

type Editing = AdminScreening | 'new' | null

export function AdminScreeningsPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const queryClient = useQueryClient()
  const [date, setDate] = useState<string>(tallinnToday())
  const [cinemaId, setCinemaId] = useState<string | null>(null)
  const [movieId, setMovieId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editing>(null)

  const screenings = useQuery({
    queryKey: ['admin-screenings', date, cinemaId, movieId, lang],
    queryFn: () => adminApi.screenings({ date, cinemaId, movieId }),
  })
  const cinemas = useQuery({ queryKey: ['cinemas'], queryFn: catalogApi.cinemas, staleTime: Infinity })
  const halls = useQuery({ queryKey: ['admin-halls'], queryFn: adminApi.halls, staleTime: Infinity })
  const movies = useQuery({ queryKey: ['admin-movies'], queryFn: adminApi.movies })

  const remove = useMutation({
    mutationFn: (id: number) => adminApi.deleteScreening(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-screenings'] })
      notifySuccess(t('admin.screeningDeleted'))
    },
    onError: notifyError,
  })

  const askDelete = (s: AdminScreening) => modals.openConfirmModal({
    title: t('admin.deleteScreeningTitle'),
    children: <Text size="sm">{s.movieTitle}, {f.dateTime(s.startsAt)}. {t('admin.deleteScreeningText')}</Text>,
    labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
    confirmProps: { color: 'red' },
    onConfirm: () => remove.mutate(s.id),
  })

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end">
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm" style={{ flex: 1, maxWidth: 760 }}>
          <DateInput label={t('admin.date')} value={date} onChange={(v) => setDate(v ?? tallinnToday())} valueFormat="DD.MM.YYYY" />
          <Select label={t('home.cinema')} placeholder={t('home.allCinemas')} clearable value={cinemaId} onChange={setCinemaId}
            data={(cinemas.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
          <Select label={t('admin.movie')} placeholder={t('admin.allMovies')} clearable searchable value={movieId}
            onChange={setMovieId} data={(movies.data ?? []).map((m) => ({ value: String(m.id), label: m.originalTitle }))} />
        </SimpleGrid>
        <Button leftSection={<IconPlus size={16} />} onClick={() => setEditing('new')}>{t('admin.addScreening')}</Button>
      </Group>

      {screenings.isPending ? <PageLoader /> : screenings.isError ? (
        <ErrorState error={screenings.error} onRetry={() => screenings.refetch()} />
      ) : screenings.data.length === 0 ? <EmptyState title={t('admin.noScreenings')} /> : (
        <Table.ScrollContainer minWidth={860}>
          <Table striped highlightOnHover verticalSpacing="xs" className="admin-table">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('admin.time')}</Table.Th>
                <Table.Th>{t('admin.movie')}</Table.Th>
                <Table.Th>{t('admin.hall')}</Table.Th>
                <Table.Th>{t('admin.language')}</Table.Th>
                <Table.Th>{t('admin.basePrice')}</Table.Th>
                <Table.Th w={160}>{t('admin.sold')}</Table.Th>
                <Table.Th w={90} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {screenings.data.map((s) => (
                <Table.Tr key={s.id}>
                  <Table.Td style={{ whiteSpace: 'nowrap' }}>
                    <Group gap={6} wrap="nowrap">
                      <Text fw={700}>{f.time(s.startsAt)}</Text>
                      <Text size="xs" c="dimmed">– {f.time(s.endsAt)}</Text>
                      <FormatBadge format={s.format} />
                    </Group>
                  </Table.Td>
                  <Table.Td><Text size="sm">{s.movieTitle}</Text></Table.Td>
                  <Table.Td><Text size="sm">{s.cinemaName} · {t('movie.hall')} {s.hallName}</Text></Table.Td>
                  <Table.Td>
                    <Text size="sm">
                      {s.language.toUpperCase()}
                      {s.subtitles.length > 0 && <Text span c="dimmed" size="xs"> / {formatLanguages(s.subtitles)}</Text>}
                    </Text>
                  </Table.Td>
                  <Table.Td>{f.money(s.basePriceCents)}</Table.Td>
                  <Table.Td>
                    <Text size="xs">{s.soldSeats} / {s.totalSeats}</Text>
                    <Progress value={s.totalSeats ? Math.round((s.soldSeats / s.totalSeats) * 100) : 0} size="sm" color="dark.1"
                      aria-label={t('admin.sold')} />
                  </Table.Td>
                  <Table.Td>
                    <Group gap={4} wrap="nowrap">
                      <Tooltip label={t('common.edit')}>
                        <ActionIcon variant="subtle" onClick={() => setEditing(s)} aria-label={t('common.edit')}>
                          <IconPencil size={16} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label={t('common.delete')}>
                        <ActionIcon variant="subtle" color="red" onClick={() => askDelete(s)} aria-label={t('common.delete')}>
                          <IconTrash size={16} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}

      <Modal opened={editing !== null} onClose={() => setEditing(null)} size="lg"
        title={editing === 'new' ? t('admin.addScreening') : t('admin.editScreening')}>
        {editing !== null && (
          <ScreeningFormView key={editing === 'new' ? 'new' : editing.id} editing={editing} date={date}
            halls={halls.data ?? []} movies={(movies.data ?? []).filter((m) => m.active)}
            onDone={() => setEditing(null)} />
        )}
      </Modal>
    </Stack>
  )
}

interface FormProps {
  editing: AdminScreening | 'new'
  date: string
  halls: AdminHall[]
  movies: AdminMovie[]
  onDone: () => void
}

function ScreeningFormView({ editing, date, halls, movies, onDone }: FormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const existing = editing === 'new' ? null : editing

  const form = useForm({
    initialValues: {
      movieId: existing ? String(existing.movieId) : null as string | null,
      hallId: existing ? String(existing.hallId) : null as string | null,
      // DateTimePicker works with plain "YYYY-MM-DD HH:mm:ss" strings, no timezone magic
      startsAt: existing ? existing.startsAtLocal.replace('T', ' ') : `${date} 19:00:00` as string | null,
      format: (existing?.format ?? 'TWO_D') as ScreeningFormat,
      language: existing?.language ?? 'en',
      subtitles: existing?.subtitles ?? ['et', 'ru'],
      price: existing ? existing.basePriceCents / 100 : 9.5 as number | string,
    },
    validate: {
      movieId: (v) => (v ? null : t('auth.required')),
      hallId: (v) => (v ? null : t('auth.required')),
      startsAt: (v) => (v ? null : t('auth.required')),
      price: (v) => (Number(v) >= 0.5 ? null : '≥ 0.50'),
    },
  })

  const save = useMutation({
    mutationFn: (v: typeof form.values) => {
      const payload = {
        movieId: Number(v.movieId),
        hallId: Number(v.hallId),
        startsAt: v.startsAt!.replace(' ', 'T'),
        format: v.format,
        language: v.language,
        subtitles: v.subtitles,
        basePriceCents: Math.round(Number(v.price) * 100),
      }
      return existing ? adminApi.updateScreening(existing.id, payload) : adminApi.createScreening(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-screenings'] })
      queryClient.invalidateQueries({ queryKey: ['movies'] })
      notifySuccess(t('admin.screeningSaved'))
      onDone()
    },
    onError: (err) => {
      if (errorCode(err) === 'SCREENING_OVERLAP') form.setFieldError('startsAt', errorMessage(err))
      else notifyError(err)
    },
  })

  const languageOptions = MOVIE_LANGUAGES.map((l) => ({ value: l, label: `${l.toUpperCase()} · ${t(`languages.${l}`)}` }))

  return (
    <form onSubmit={form.onSubmit((v) => save.mutate(v))}>
      <Stack>
        <Select label={t('admin.movie')} withAsterisk searchable data={movies.map((m) => ({ value: String(m.id), label: m.originalTitle }))}
          {...form.getInputProps('movieId')} />
        <Select label={t('admin.hall')} withAsterisk
          data={halls.map((h) => ({ value: String(h.id), label: `${h.cinemaName} · ${t('movie.hall')} ${h.name} (${h.seatCount})` }))}
          {...form.getInputProps('hallId')} />
        <DateTimePicker label={t('admin.startsAt')} withAsterisk valueFormat="DD.MM.YYYY HH:mm" {...form.getInputProps('startsAt')} />
        <Stack gap={4}>
          <Text size="sm" fw={500}>{t('admin.format')}</Text>
          <SegmentedControl data={[{ value: 'TWO_D', label: '2D' }, { value: 'THREE_D', label: '3D' }]}
            {...form.getInputProps('format')} />
        </Stack>
        <Group grow align="flex-start">
          <Select label={t('admin.language')} allowDeselect={false} data={languageOptions} {...form.getInputProps('language')} />
          <MultiSelect label={t('admin.subtitles')} data={languageOptions} {...form.getInputProps('subtitles')} />
        </Group>
        <NumberInput label={t('admin.basePrice')} description={t('admin.vipNote')} decimalScale={2} fixedDecimalScale
          min={0.5} step={0.5} prefix="€ " {...form.getInputProps('price')} />
        {existing && existing.soldSeats > 0 && (
          <Badge color="yellow" variant="light">{t('errors.SCREENING_HAS_BOOKINGS')}</Badge>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onDone}>{t('common.cancel')}</Button>
          <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
        </Group>
      </Stack>
    </form>
  )
}
