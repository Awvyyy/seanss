import { Button, Center, Stack, Text, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { usePageMeta } from '../utils/usePageMeta'

export function NotFoundPage() {
  const { t } = useTranslation()
  usePageMeta(t('notFound.title'))
  return (
    <Center py={80}>
      <Stack align="center" gap="sm">
        <Title order={1} size={64} c="dimmed">404</Title>
        <Title order={2}>{t('notFound.title')}</Title>
        <Text c="dimmed">{t('notFound.text')}</Text>
        <Button component={Link} to="/" mt="md">{t('notFound.home')}</Button>
      </Stack>
    </Center>
  )
}
