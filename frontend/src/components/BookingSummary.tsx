import { Box, Divider, Group, Stack, Text } from '@mantine/core'
import { IconCalendar, IconMapPin } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { Booking } from '../api/types'
import { useFormat } from '../utils/format'
import { AgeBadge, FormatBadge, LanguageLine, Poster } from './bits'

export function BookingSummary({ booking }: { booking: Booking }) {
  const { t } = useTranslation()
  const f = useFormat()
  const s = booking.screening

  return (
    <Stack gap="sm">
      <Group align="flex-start" wrap="nowrap" gap="md">
        <Box w={72} style={{ flexShrink: 0 }}>
          <Poster url={s.movie.posterUrl} title={s.movie.title} radius={6} />
        </Box>
        <Stack gap={4}>
          <Group gap={6}>
            <Text fw={700} size="lg">{s.movie.title}</Text>
            <AgeBadge rating={s.movie.ageRating} />
            <FormatBadge format={s.format} />
          </Group>
          <Group gap={6} c="dimmed">
            <IconCalendar size={14} />
            <Text size="sm" className="num">{f.dateTime(s.startsAt)}</Text>
          </Group>
          {/* pin stays on the first line when the address wraps on phones */}
          <Group gap={6} c="dimmed" wrap="nowrap" align="flex-start">
            <IconMapPin size={14} style={{ flexShrink: 0, marginTop: 3 }} />
            <Text size="sm">{s.cinema.name} · {t('movie.hall')} {s.hallName} · {s.cinema.address}</Text>
          </Group>
          <LanguageLine language={s.language} subtitles={s.subtitles} />
        </Stack>
      </Group>
      <Divider color="dark.5" />
      <Stack gap={4}>
        {booking.seats.map((seat) => (
          <Group key={seat.seatId} justify="space-between">
            <Text size="sm">
              {t('seats.seatLabel', { row: seat.rowNo, seat: seat.seatNo })}
              {seat.type === 'VIP' && <Text span c="gold.4" fw={700} size="xs"> VIP</Text>}
            </Text>
            <Text size="sm" className="num">{f.money(seat.priceCents)}</Text>
          </Group>
        ))}
      </Stack>
      <Divider color="dark.5" />
      <Group justify="space-between">
        <Text fw={700}>{t('seats.total')}</Text>
        <Text fw={800} fz={22} className="num">{f.money(booking.totalCents)}</Text>
      </Group>
    </Stack>
  )
}
