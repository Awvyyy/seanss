import { Badge, Button, Grid, Group, Select, Stack, Text, TextInput, Title, UnstyledButton } from '@mantine/core'
import { IconAlertTriangle, IconCamera, IconCameraOff, IconCircleCheck, IconCircleX, IconScan } from '@tabler/icons-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { catalogApi, staffApi } from '../api/endpoints'
import type { CheckResult, TicketCheck } from '../api/types'
import { notifyError } from '../utils/errors'
import { useFormat } from '../utils/format'
import { seatsByRow } from '../utils/seats'
import { usePageMeta } from '../utils/usePageMeta'

const DOOR_KEY = 'cinema.door'

type Tone = 'ok' | 'wait' | 'stop'

const TONES: Record<CheckResult, Tone> = {
  ADMIT: 'ok',
  TOO_EARLY: 'wait',
  WRONG_CINEMA: 'wait',
  NOT_FOUND: 'stop',
  NOT_VALID: 'stop',
  ALREADY_USED: 'stop',
  ENDED: 'stop',
}

const TONE_ICONS = { ok: IconCircleCheck, wait: IconAlertTriangle, stop: IconCircleX }

interface Scan extends TicketCheck {
  id: number
  code: string
}

// the door: a usb scanner types the qr text + enter into the focused field, a phone uses its camera.
// both end up in the same check, and the answer has to be readable from arm's length
export function StaffCheckPage() {
  const { t } = useTranslation()
  usePageMeta(t('staff.title'))
  const cinemas = useQuery({ queryKey: ['cinemas'], queryFn: catalogApi.cinemas })
  const [door, setDoor] = useState<string | null>(() => localStorage.getItem(DOOR_KEY))
  const [code, setCode] = useState('')
  const [camera, setCamera] = useState(false)
  const [scans, setScans] = useState<Scan[]>([])
  const input = useRef<HTMLInputElement>(null)
  const lastCamera = useRef({ code: '', at: 0 })

  const check = useMutation({
    mutationFn: (raw: string) => staffApi.check(raw, door ? Number(door) : null),
    onSuccess: (res, raw) => {
      setScans((list) => [{ ...res, id: Date.now(), code: raw }, ...list].slice(0, 7))
      navigator.vibrate?.(res.result === 'ADMIT' ? 60 : [90, 60, 90])
    },
    onError: notifyError,
  })
  const run = check.mutate

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const raw = code.trim()
    if (!raw) return
    run(raw)
    setCode('')
    input.current?.focus()
  }

  // the camera sees the same code for a second or two, only the first read counts
  const onCameraCode = useCallback((text: string) => {
    const now = Date.now()
    if (text === lastCamera.current.code && now - lastCamera.current.at < 4000) return
    lastCamera.current = { code: text, at: now }
    run(text)
  }, [run])

  const chooseDoor = (value: string | null) => {
    setDoor(value)
    if (value) localStorage.setItem(DOOR_KEY, value)
    else localStorage.removeItem(DOOR_KEY)
  }

  const latest = scans[0]

  return (
    <Stack gap={28}>
      <Stack gap={6}>
        <Title order={1} className="title-xl" fz={{ base: 30, sm: 40 }}>{t('staff.title')}</Title>
        <Text c="dark.1">{t('staff.subtitle')}</Text>
      </Stack>

      <Grid gap={{ base: 'lg', md: 40 }}>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Stack gap="md">
            {/* with no entrance picked a ticket for another cinema passes too, so that's said right here */}
            <Select label={t('staff.cinema')} placeholder={t('staff.anyCinema')} clearable value={door} onChange={chooseDoor}
              description={door ? undefined : t('staff.anyCinemaHint')}
              data={(cinemas.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
              classNames={{ input: 'glass-input' }} />
            <form onSubmit={submit}>
              <Group gap="sm" align="flex-end" wrap="nowrap">
                <TextInput ref={input} label={t('staff.code')} placeholder={t('staff.codePlaceholder')} value={code}
                  onChange={(e) => setCode(e.currentTarget.value)} autoFocus autoComplete="off" autoCapitalize="characters"
                  spellCheck={false} size="md" style={{ flex: 1 }} classNames={{ input: 'glass-input door-code' }} />
                <Button type="submit" size="md" loading={check.isPending} leftSection={<IconScan size={18} />}>
                  {t('staff.check')}
                </Button>
              </Group>
            </form>
            <Button variant="default" className="glass-btn" size="md"
              leftSection={camera ? <IconCameraOff size={18} /> : <IconCamera size={18} />}
              onClick={() => setCamera((on) => !on)}>
              {camera ? t('staff.stopCamera') : t('staff.camera')}
            </Button>
            {camera && <QrCamera onCode={onCameraCode} />}
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 7 }}>
          <Stack gap="lg">
            {latest ? <ResultPanel key={latest.id} scan={latest} /> : (
              <div className="door-result" data-tone="idle" role="status">
                <Group gap="md" wrap="nowrap">
                  <IconScan size={34} stroke={1.6} color="var(--mantine-color-dark-2)" aria-hidden="true" />
                  <Text fz={20} fw={650} c="dark.1">{t('staff.ready')}</Text>
                </Group>
              </div>
            )}
            {scans.length > 1 && <Recent scans={scans.slice(1)} onPick={(s) => setCode(s.code)} />}
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  )
}

function ResultPanel({ scan }: { scan: Scan }) {
  const { t } = useTranslation()
  const f = useFormat()
  const tone = TONES[scan.result]
  const Icon = TONE_ICONS[tone]
  const ticket = scan.ticket

  const hint = (() => {
    switch (scan.result) {
      case 'NOT_FOUND': return t('staff.hints.NOT_FOUND')
      case 'NOT_VALID': return ticket ? t('staff.hints.NOT_VALID', { status: t(`status.${ticket.status}`) }) : null
      case 'ALREADY_USED': return ticket?.checkedInAt ? t('staff.hints.ALREADY_USED', { time: f.dateTime(ticket.checkedInAt) }) : null
      case 'WRONG_CINEMA': return ticket ? t('staff.hints.WRONG_CINEMA', { cinema: ticket.cinemaName }) : null
      case 'ENDED': return ticket ? t('staff.hints.ENDED', { time: f.time(ticket.endsAt) }) : null
      case 'TOO_EARLY': return ticket ? t('staff.hints.TOO_EARLY', { when: f.dateTime(ticket.startsAt) }) : null
      default: return null
    }
  })()

  return (
    <div className="door-result" data-tone={tone} role="status" aria-live="assertive">
      <Stack gap={18}>
        <Group gap="md" wrap="nowrap" align="center">
          <Icon size={46} stroke={1.8} className="door-icon" aria-hidden="true" />
          <Stack gap={2} style={{ minWidth: 0 }}>
            <Text className="door-verdict">{t(`staff.results.${scan.result}`)}</Text>
            {hint && <Text className="door-hint">{hint}</Text>}
          </Stack>
        </Group>

        {ticket && (
          <Stack gap={10} className="door-ticket">
            <Group gap="sm" wrap="nowrap" align="baseline" justify="space-between">
              <Text fw={750} fz={{ base: 20, sm: 24 }} lh={1.2} style={{ minWidth: 0 }}>{ticket.movieTitle}</Text>
              <Badge variant="outline" color="gray" radius="sm" size="lg" style={{ flexShrink: 0 }}>{ticket.ageRating}</Badge>
            </Group>
            {/* a family of four reads big, a whole school class gets smaller type */}
            <Text fw={700} fz={ticket.seats.length > 6 ? { base: 17, sm: 20 } : { base: 22, sm: 28 }} lh={1.2} className="num">
              {t('movie.hall')} {ticket.hallName} · {seatsByRow(ticket.seats, (row, list) => t('tickets.rowSeats', { row, seats: list }))}
            </Text>
            <Text fz={15} className="door-hint num">
              {f.dateTime(ticket.startsAt)} · {ticket.cinemaName}
              {ticket.format === 'THREE_D' && ' · 3D'}
            </Text>
            <Text fz={15} className="door-hint">
              {t('staff.holder')}: {ticket.holderName}
              {ticket.shortCode && <Text span className="num" ml={8} fw={600} lts="0.08em">{ticket.shortCode}</Text>}
            </Text>
          </Stack>
        )}
      </Stack>
    </div>
  )
}

function Recent({ scans, onPick }: { scans: Scan[]; onPick: (s: Scan) => void }) {
  const { t } = useTranslation()
  const f = useFormat()
  return (
    <Stack gap={8}>
      <Text size="sm" fw={600} c="dark.1">{t('staff.recent')}</Text>
      {scans.map((s) => {
        const Icon = TONE_ICONS[TONES[s.result]]
        return (
          <UnstyledButton key={s.id} className="soon-row door-recent" data-tone={TONES[s.result]} onClick={() => onPick(s)}>
            <Icon size={18} className="door-icon" aria-hidden="true" />
            <Stack gap={1} style={{ flex: 1, minWidth: 0 }}>
              <Text fw={650} fz={14} truncate>{s.ticket?.movieTitle ?? s.code}</Text>
              <Text fz={12} c="dark.1" className="num" truncate>
                {t(`staff.results.${s.result}`)}
                {s.ticket && ` · ${f.time(s.ticket.startsAt)} · ${t('movie.hall')} ${s.ticket.hallName}`}
              </Text>
            </Stack>
            {s.ticket?.shortCode && <Text fz={12} c="dark.1" className="num" fw={600}>{s.ticket.shortCode}</Text>}
          </UnstyledButton>
        )
      })}
    </Stack>
  )
}

// reads QR codes from the back camera. jsQR is loaded only here, nobody else needs it
function QrCamera({ onCode }: { onCode: (text: string) => void }) {
  const { t } = useTranslation()
  const video = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  const latest = useRef(onCode)
  useEffect(() => {
    latest.current = onCode
  }, [onCode])

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | null = null
    let timer = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    const start = async () => {
      try {
        const [media, { default: jsQR }] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
          import('jsqr'),
        ])
        stream = media
        const el = video.current
        if (stopped || !el || !ctx) return
        el.srcObject = media
        await el.play()

        const tick = () => {
          if (stopped) return
          if (el.readyState >= 2 && el.videoWidth > 0) {
            // only the square in the middle, scaled down: matches the frame on screen and keeps phones cool
            const side = Math.min(el.videoWidth, el.videoHeight) * 0.75
            const size = 480
            canvas.width = size
            canvas.height = size
            ctx.drawImage(el, (el.videoWidth - side) / 2, (el.videoHeight - side) / 2, side, side, 0, 0, size, size)
            const found = jsQR(ctx.getImageData(0, 0, size, size).data, size, size, { inversionAttempts: 'dontInvert' })
            if (found?.data) latest.current(found.data)
          }
          timer = window.setTimeout(tick, 120)
        }
        tick()
      } catch {
        if (!stopped) setFailed(true)
      }
    }
    start()

    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  if (failed) return <Text size="sm" c="red.3">{t('staff.cameraError')}</Text>
  return (
    <div className="door-camera">
      <video ref={video} muted playsInline aria-label={t('staff.camera')} />
      <span className="door-frame" aria-hidden="true" />
    </div>
  )
}
