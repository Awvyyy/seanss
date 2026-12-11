import { useTranslation } from 'react-i18next'
import type { Lang } from '../i18n'
import { currentLang } from '../i18n'

export const TZ = 'Europe/Tallinn'

const LOCALES: Record<Lang, string> = { et: 'et-EE', en: 'en-GB', ru: 'ru-RU' }

export function localeOf(lang: Lang = currentLang()) {
  return LOCALES[lang]
}

// en-CA happens to format dates as YYYY-MM-DD, handy for "what day is it in tallinn"
const ymdFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })

export function tallinnToday(): string {
  return ymdFormatter.format(new Date())
}

export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function toYmd(iso: string): string {
  return ymdFormatter.format(new Date(iso))
}

export function useFormat() {
  const { t } = useTranslation()
  const locale = LOCALES[currentLang()]

  return {
    money: (cents: number) =>
      new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(cents / 100),
    time: (iso: string) =>
      new Intl.DateTimeFormat(locale, { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(iso)),
    date: (iso: string) =>
      new Intl.DateTimeFormat(locale, { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'long' }).format(new Date(iso)),
    dateTime: (iso: string) =>
      new Intl.DateTimeFormat(locale, {
        timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
      }).format(new Date(iso)),
    shortDateTime: (iso: string) =>
      new Intl.DateTimeFormat(locale, {
        timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
      }).format(new Date(iso)),
    day: (ymd: string) => {
      const today = tallinnToday()
      if (ymd === today) return t('common.today')
      if (ymd === addDays(today, 1)) return t('common.tomorrow')
      return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
        .format(new Date(`${ymd}T12:00:00Z`))
    },
    plainDate: (ymd: string) =>
      new Intl.DateTimeFormat(locale, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
        .format(new Date(`${ymd}T12:00:00Z`)),
    duration: (min: number) => {
      const h = Math.floor(min / 60)
      const m = min % 60
      return h > 0 ? t('common.hours', { h, m }) : t('common.minutes', { m })
    },
  }
}

// "Kino Kesklinn" -> "Kesklinn", fits under a showtime
export const shortCinema = (name: string) => name.replace(/^Kino\s+/i, '')

export function formatLanguages(codes: string[]): string {
  return codes.map((c) => c.toUpperCase()).join(', ')
}
