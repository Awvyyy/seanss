import { useEffect, useState } from 'react'
import type { Cinema, CinemaScreenings, ScreeningBrief } from '../api/types'
import { TZ, tallinnToday, toYmd } from './format'

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

// minutes since tallinn midnight of `ymd`. a film ending after midnight goes past 1440, that's on purpose
export function minuteOfDay(when: Date, ymd: string): number {
  const [h, m] = clock.format(when).split(':').map(Number)
  const days = Math.round((Date.parse(toYmd(when.toISOString())) - Date.parse(ymd)) / 86_400_000)
  return days * 1440 + h * 60 + m
}

export interface Slot {
  screening: ScreeningBrief
  cinema: Cinema
  start: number
  end: number
  endsAt: string
}

export function slotsOf(day: CinemaScreenings[], ymd: string, durationMin: number): Slot[] {
  return day.flatMap(({ cinema, screenings }) => screenings.map((screening) => {
    const begins = new Date(screening.startsAt)
    const start = minuteOfDay(begins, ymd)
    const endsAt = new Date(begins.getTime() + durationMin * 60_000).toISOString()
    return { screening, cinema, start, end: start + durationMin, endsAt }
  })).sort((a, b) => a.start - b.start)
}

// the same frame every day (10:00 to midnight) so the eye learns where evening is,
// stretched only when something starts earlier or runs past midnight
export function axisOf(slots: Slot[]) {
  const from = Math.min(600, ...slots.map((s) => Math.floor(s.start / 60) * 60))
  const to = Math.max(1440, ...slots.map((s) => Math.ceil(s.end / 60) * 60))
  return { from, to }
}

// two halls of one cinema can overlap in time, those go on separate rows of its lane
export function packRows(slots: Slot[]): Slot[][] {
  const rows: { end: number; slots: Slot[] }[] = []
  for (const slot of slots) {
    const row = rows.find((r) => r.end + 10 <= slot.start)
    if (row) {
      row.slots.push(slot)
      row.end = slot.end
    } else {
      rows.push({ end: slot.end, slots: [slot] })
    }
  }
  return rows.map((r) => r.slots)
}

export type DayPart = 'morning' | 'afternoon' | 'evening'

export const partOf = (minute: number): DayPart => (minute < 720 ? 'morning' : minute < 1080 ? 'afternoon' : 'evening')

export const occupancy = (s: ScreeningBrief) => (s.seatsTotal > 0 ? 1 - s.seatsFree / s.seatsTotal : 0)

export const almostFull = (s: ScreeningBrief) => s.seatsFree > 0 && s.seatsFree / s.seatsTotal < 0.15

// one value when every screening of the day shares it, so it can be said once in the heading
export function shared<T>(slots: Slot[], pick: (s: ScreeningBrief) => T): T | undefined {
  const values = new Set(slots.map((s) => JSON.stringify(pick(s.screening))))
  return values.size === 1 ? pick(slots[0].screening) : undefined
}

// minute of the day in tallinn right now, ticking; null when `ymd` isn't today
export function useNowMinute(ymd: string): number | null {
  const today = ymd === tallinnToday()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!today) return
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [today])
  return today ? minuteOfDay(now, ymd) : null
}
