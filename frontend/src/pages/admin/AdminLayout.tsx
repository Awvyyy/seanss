import { Stack, Tabs, Title } from '@mantine/core'
import { IconCalendarEvent, IconMovie, IconTicket, IconUsers } from '@tabler/icons-react'
import { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { PageLoader } from '../../components/PageState'
import { usePageMeta } from '../../utils/usePageMeta'

export function AdminLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [, , tab = 'movies', sub] = location.pathname.split('/')
  // each tab names itself in the browser tab and the history list. set here and not in the pages,
  // a parent's effect runs after its children's and would overwrite theirs
  const part = tab === 'movies' && sub ? t(sub === 'new' ? 'admin.newMovie' : 'admin.editMovie')
    : t(`admin.${tab as 'movies' | 'screenings' | 'bookings' | 'users'}`)
  usePageMeta(`${part} · ${t('admin.title')}`)

  return (
    <Stack gap="lg">
      <Title order={1}>{t('admin.title')}</Title>
      <Tabs value={tab} onChange={(value) => value && navigate(`/admin/${value}`)}>
        <Tabs.List>
          <Tabs.Tab value="movies" leftSection={<IconMovie size={16} />}>{t('admin.movies')}</Tabs.Tab>
          <Tabs.Tab value="screenings" leftSection={<IconCalendarEvent size={16} />}>{t('admin.screenings')}</Tabs.Tab>
          <Tabs.Tab value="bookings" leftSection={<IconTicket size={16} />}>{t('admin.bookings')}</Tabs.Tab>
          <Tabs.Tab value="users" leftSection={<IconUsers size={16} />}>{t('admin.users')}</Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
    </Stack>
  )
}
