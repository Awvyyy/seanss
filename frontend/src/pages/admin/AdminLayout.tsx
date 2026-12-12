import { Stack, Tabs, Title } from '@mantine/core'
import { IconCalendarEvent, IconMovie, IconTicket, IconUsers } from '@tabler/icons-react'
import { Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { PageLoader } from '../../components/PageState'
import { usePageMeta } from '../../utils/usePageMeta'

export function AdminLayout() {
  const { t } = useTranslation()
  usePageMeta(t('admin.title'))
  const navigate = useNavigate()
  const location = useLocation()
  const tab = location.pathname.split('/')[2] ?? 'movies'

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
