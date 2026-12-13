import type { Booking } from '../api/types'

// a calendar file for one ticket. times go in as UTC, every calendar app shows them in its own zone
export function downloadIcs(b: Booking, description: string) {
  const start = new Date(b.screening.startsAt)
  const end = new Date(start.getTime() + b.screening.movie.durationMin * 60_000)
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const text = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Seanss//Ticket//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:booking-${b.id}@seanss.eu`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${text(b.screening.movie.title)}`,
    `LOCATION:${text(`${b.screening.cinema.name}, ${b.screening.cinema.address}`)}`,
    `DESCRIPTION:${text(description)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `seanss-${b.id}.ics`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
