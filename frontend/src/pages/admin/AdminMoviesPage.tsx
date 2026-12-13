import { ActionIcon, Badge, Box, Button, Group, Table, Text, Tooltip } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { adminApi } from '../../api/endpoints'
import type { AdminMovie } from '../../api/types'
import { AgeBadge, Poster } from '../../components/bits'
import { EmptyState, ErrorState, PageLoader } from '../../components/PageState'
import { useLang } from '../../i18n/useLang'
import { notifyError, notifySuccess } from '../../utils/errors'
import { useFormat } from '../../utils/format'

export function AdminMoviesPage() {
  const { t } = useTranslation()
  const f = useFormat()
  const lang = useLang()
  const queryClient = useQueryClient()
  const movies = useQuery({ queryKey: ['admin-movies'], queryFn: adminApi.movies })

  const remove = useMutation({
    mutationFn: (id: number) => adminApi.deleteMovie(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-movies'] })
      notifySuccess(t('admin.movieDeleted'))
    },
    onError: notifyError,
  })

  const askDelete = (movie: AdminMovie) => modals.openConfirmModal({
    title: t('admin.deleteMovieTitle'),
    children: <Text size="sm">{movie.originalTitle}. {t('admin.deleteMovieText')}</Text>,
    labels: { confirm: t('common.delete'), cancel: t('common.cancel') },
    confirmProps: { color: 'red' },
    onConfirm: () => remove.mutate(movie.id),
  })

  if (movies.isPending) return <PageLoader />
  if (movies.isError) return <ErrorState error={movies.error} onRetry={() => movies.refetch()} />

  return (
    <>
      <Group justify="flex-end">
        <Button component={Link} to="/admin/movies/new" leftSection={<IconPlus size={16} />}>{t('admin.addMovie')}</Button>
      </Group>
      {movies.data.length === 0 ? <EmptyState title={t('admin.noMovies')} /> : (
        <Table.ScrollContainer minWidth={760}>
          <Table striped highlightOnHover verticalSpacing="xs" className="admin-table">
            <Table.Thead>
              <Table.Tr>
                <Table.Th w={56} />
                <Table.Th>{t('admin.movie')}</Table.Th>
                <Table.Th>{t('admin.genres')}</Table.Th>
                <Table.Th>{t('admin.duration')}</Table.Th>
                <Table.Th>{t('admin.ageRating')}</Table.Th>
                <Table.Th>{t('admin.screeningsCount')}</Table.Th>
                <Table.Th>{t('admin.status')}</Table.Th>
                <Table.Th w={90} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {movies.data.map((m) => {
                const localTitle = m.translations[lang]?.title ?? m.translations.en?.title
                return (
                  <Table.Tr key={m.id}>
                    <Table.Td>
                      <Box w={40}><Poster url={m.posterUrl} title={m.originalTitle} radius={4} /></Box>
                    </Table.Td>
                    <Table.Td>
                      <Text fw={600}>{m.originalTitle}</Text>
                      {localTitle && localTitle !== m.originalTitle && <Text size="xs" c="dimmed">{localTitle}</Text>}
                    </Table.Td>
                    <Table.Td><Text size="sm">{m.genres.map((g) => t(`genres.${g}`)).join(', ')}</Text></Table.Td>
                    <Table.Td>{f.duration(m.durationMin)}</Table.Td>
                    <Table.Td><AgeBadge rating={m.ageRating} /></Table.Td>
                    <Table.Td>{m.screeningCount}</Table.Td>
                    <Table.Td>
                      <Badge color={m.active ? 'green' : 'gray'} variant="light">
                        {m.active ? t('admin.shown') : t('admin.hidden')}
                      </Badge>
                    </Table.Td>
                    <Table.Td>
                      <Group gap={4} wrap="nowrap">
                        <Tooltip label={t('common.edit')}>
                          <ActionIcon component={Link} to={`/admin/movies/${m.id}`} variant="subtle" aria-label={t('common.edit')}>
                            <IconPencil size={16} />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label={t('common.delete')}>
                          <ActionIcon variant="subtle" color="red" onClick={() => askDelete(m)} aria-label={t('common.delete')}>
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </>
  )
}
