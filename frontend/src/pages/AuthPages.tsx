import { Alert, Anchor, Button, Card, Center, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useQuery } from '@tanstack/react-query'
import { IconAlertTriangle, IconInfoCircle } from '@tabler/icons-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { catalogApi } from '../api/endpoints'
import { useAuth } from '../auth/useAuth'
import { useLang } from '../i18n/useLang'
import { addDays, tallinnToday } from '../utils/format'
import { errorMessage } from '../utils/errors'
import { usePageMeta } from '../utils/usePageMeta'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function useRedirectTarget() {
  const location = useLocation()
  return (location.state as { from?: string } | null)?.from ?? '/'
}

export function LoginPage() {
  const { t } = useTranslation()
  usePageMeta(t('nav.login'))
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const from = useRedirectTarget()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: {
      email: (v) => (EMAIL_RE.test(v.trim()) ? null : t('auth.invalidEmail')),
      password: (v) => (v ? null : t('auth.required')),
    },
  })

  if (user) return <Navigate to={from} replace />

  const submit = form.onSubmit(async (values) => {
    setError(null)
    setSubmitting(true)
    try {
      await login(values.email.trim(), values.password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  })

  return (
    <AuthCard title={t('auth.loginTitle')}>
      {from.startsWith('/screenings') && (
        <Alert icon={<IconInfoCircle />} color="blue" variant="light">{t('auth.loginToBook')}</Alert>
      )}
      <form onSubmit={submit}>
        <Stack>
          <TextInput label={t('auth.email')} autoComplete="email" {...form.getInputProps('email')} />
          <PasswordInput label={t('auth.password')} autoComplete="current-password" {...form.getInputProps('password')} />
          {error && <Alert color="red" icon={<IconAlertTriangle />}>{error}</Alert>}
          <Button type="submit" loading={submitting} fullWidth>{t('auth.login')}</Button>
        </Stack>
      </form>
      <Text size="sm" ta="center">
        {t('auth.noAccount')}{' '}
        <Anchor component={Link} to="/register" state={{ from }}>{t('auth.register')}</Anchor>
      </Text>
    </AuthCard>
  )
}

export function RegisterPage() {
  const { t } = useTranslation()
  usePageMeta(t('nav.register'))
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const from = useRedirectTarget()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm({
    initialValues: { fullName: '', email: '', password: '' },
    validate: {
      fullName: (v) => (v.trim() ? null : t('auth.required')),
      email: (v) => (EMAIL_RE.test(v.trim()) ? null : t('auth.invalidEmail')),
      password: (v) => (v.length >= 8 && /\p{L}/u.test(v) && /\d/.test(v) ? null : t('auth.passwordHint')),
    },
  })

  if (user) return <Navigate to={from} replace />

  const submit = form.onSubmit(async (values) => {
    setError(null)
    setSubmitting(true)
    try {
      await register(values.email.trim(), values.password, values.fullName.trim())
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  })

  return (
    <AuthCard title={t('auth.registerTitle')}>
      <form onSubmit={submit}>
        <Stack>
          <TextInput label={t('auth.fullName')} autoComplete="name" {...form.getInputProps('fullName')} />
          <TextInput label={t('auth.email')} autoComplete="email" {...form.getInputProps('email')} />
          <PasswordInput label={t('auth.password')} description={t('auth.passwordHint')} autoComplete="new-password"
            {...form.getInputProps('password')} />
          {error && <Alert color="red" icon={<IconAlertTriangle />}>{error}</Alert>}
          <Button type="submit" loading={submitting} fullWidth>{t('auth.register')}</Button>
        </Stack>
      </form>
      <Text size="sm" ta="center">
        {t('auth.haveAccount')}{' '}
        <Anchor component={Link} to="/login" state={{ from }}>{t('auth.login')}</Anchor>
      </Text>
    </AuthCard>
  )
}

// the wall behind the form is whatever is playing today, same query as the home page so its usually cached.
// after the last show of the night today is empty, so it falls back to tomorrow
function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  const lang = useLang()
  const today = tallinnToday()
  const tomorrow = addDays(today, 1)
  const todays = useQuery({
    queryKey: ['movies', lang, today, null, null, null, null, ''],
    queryFn: () => catalogApi.movies({ date: today }),
  })
  const dayIsOver = todays.isSuccess && todays.data.length === 0
  const tomorrows = useQuery({
    queryKey: ['movies', lang, tomorrow, null, null, null, null, ''],
    queryFn: () => catalogApi.movies({ date: tomorrow }),
    enabled: dayIsOver,
  })
  const movies = (dayIsOver ? tomorrows.data : todays.data) ?? []
  const posters = movies.map((m) => m.posterUrl).filter((url): url is string => !!url)

  return (
    <>
      <div className="poster-wall" aria-hidden="true">
        {[...posters, ...posters, ...posters].map((url, i) => <img key={i} src={url} alt="" />)}
      </div>
      <Center py={48} pos="relative" style={{ zIndex: 1 }}>
        <Card padding={36} w="100%" maw={440} shadow="xl" style={{ border: '1px solid var(--mantine-color-dark-5)' }}>
          <Stack>
            <Title order={1} fz={28} lts="-0.02em">{title}</Title>
            {children}
          </Stack>
        </Card>
      </Center>
    </>
  )
}
