import { Anchor, Stack, Text, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { SUPPORT_EMAIL } from '../utils/company'
import { usePageMeta } from '../utils/usePageMeta'

export type LegalDoc = 'terms' | 'privacy' | 'cookies'

// terms, privacy and cookies share one plain reading layout, the texts live in the dictionaries.
// 600px keeps a line around 75 characters, any wider and the eye loses its place going back
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { t } = useTranslation()
  usePageMeta(t(`legal.${doc}.title`))
  const sections = t(`legal.${doc}.sections`, { returnObjects: true }) as { title: string; text: string }[]

  return (
    <Stack component="article" className="legal" gap={28} maw={600} w="100%" mx="auto" py={16}>
      <Stack gap={8}>
        <Title order={1} className="title-xl" fz={{ base: 34, sm: 44 }}>{t(`legal.${doc}.title`)}</Title>
        <Text size="sm" c="dark.2">{t('legal.updated')}</Text>
      </Stack>
      <Text fz={17} lh={1.65} c="dark.0">{t(`legal.${doc}.intro`)}</Text>
      {sections.map((s) => (
        <Stack key={s.title} gap={6}>
          <Title order={2} fz={20}>{s.title}</Title>
          <Text lh={1.7} c="dark.1">{s.text}</Text>
        </Stack>
      ))}
      <Text c="dark.1">
        {t('legal.contact')} <Anchor href={`mailto:${SUPPORT_EMAIL}`} c="red.4">{SUPPORT_EMAIL}</Anchor>
      </Text>
    </Stack>
  )
}
