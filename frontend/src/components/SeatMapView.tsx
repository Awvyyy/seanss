import { ScrollArea } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { useEffect, useId, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { SeatMap, SeatView } from '../api/types'
import { useFormat } from '../utils/format'
import classes from './SeatMapView.module.css'

interface Props {
  map: SeatMap
  selected: Set<number>
  onToggle: (seat: SeatView, rowNo: number) => void
  disabled?: boolean
}

// how much a row bends towards the screen at its ends, px per seat² away from the middle
const BEND = 0.22

// the hall as a dark room lit by the screen (in the film's color, --film comes from the page).
// rows bend like in a real cinema and the floor leans back a little on bigger screens
export function SeatMapView({ map, selected, onToggle, disabled }: Props) {
  const { t } = useTranslation()
  const f = useFormat()
  const viewport = useRef<HTMLDivElement>(null)
  // useId gives things like «r1», which break inside url(#...)
  const glowId = `screen-glow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  // on a phone the hall is wider than the screen. start in the middle, thats where the good seats are
  useEffect(() => {
    const v = viewport.current
    if (v && v.scrollWidth > v.clientWidth) v.scrollLeft = (v.scrollWidth - v.clientWidth) / 2
  }, [map.screeningId])

  // the legend names the price of each kind of seat, "from" when rows differ
  const all = map.rows.flatMap((r) => r.seats)
  const hasVip = all.some((s) => s.type === 'VIP')
  const priceOf = (type: 'STANDARD' | 'VIP') => {
    const prices = all.filter((s) => (s.type === 'VIP') === (type === 'VIP')).map((s) => s.priceCents)
    if (prices.length === 0) return ''
    const low = Math.min(...prices)
    return low === Math.max(...prices) ? f.money(low) : t('movie.from', { price: f.money(low) })
  }

  const bend = (d: number) => ({ '--bend': `${(-d * d * BEND).toFixed(1)}px` }) as CSSProperties

  return (
    <div className={classes.room}>
      <div className={classes.stage} aria-hidden="true">
        {/* the screen: a thin curved line, brightest in the middle, fading out at the ends.
            the soft glow under it is plain css (.stage::after), no hard edges */}
        <svg className={classes.screen} viewBox="0 0 600 40" preserveAspectRatio="none">
          <defs>
            <linearGradient id={glowId} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" style={{ stopColor: 'var(--screen-light)', stopOpacity: 0 }} />
              <stop offset="0.18" style={{ stopColor: 'var(--screen-light)', stopOpacity: 1 }} />
              <stop offset="0.82" style={{ stopColor: 'var(--screen-light)', stopOpacity: 1 }} />
              <stop offset="1" style={{ stopColor: 'var(--screen-light)', stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <path d="M6 34 Q300 -4 594 34" className={classes.screenLine} stroke={`url(#${glowId})`} />
        </svg>
        <div className={classes.screenLabel}>{t('seats.screen')}</div>
      </div>

      <ScrollArea type="auto" offsetScrollbars="x" viewportRef={viewport}>
        <div className={classes.hall}>
          {map.rows.map((row) => {
            const mid = (row.seats.length - 1) / 2
            return (
              <div key={row.rowNo} className={classes.row}>
                <span className={classes.rowLabel} style={bend(mid + 1.4)}>{row.rowNo}</span>
                <div className={classes.seats}>
                  {row.seats.map((seat, i) => {
                    // MINE = held by me in an older booking, its free for me to pick again
                    const taken = seat.status === 'SOLD' || seat.status === 'HELD'
                    const isSelected = selected.has(seat.id)
                    const label = `${t('seats.seatLabel', { row: row.rowNo, seat: seat.seatNo })} · ${taken ? t('seats.legendTaken') : f.money(seat.priceCents)}`
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        style={bend(i - mid)}
                        className={[classes.seat, seat.type === 'VIP' && classes.vip, isSelected && classes.selected,
                          taken && classes.taken].filter(Boolean).join(' ')}
                        disabled={taken || disabled}
                        aria-pressed={isSelected}
                        aria-label={label}
                        title={label}
                        onClick={() => onToggle(seat, row.rowNo)}
                      >
                        {taken ? <IconX size={13} stroke={2.5} aria-hidden="true" /> : seat.seatNo}
                      </button>
                    )
                  })}
                </div>
                <span className={classes.rowLabel} style={bend(mid + 1.4)}>{row.rowNo}</span>
              </div>
            )
          })}
        </div>
      </ScrollArea>

      <div className={classes.legend}>
        <LegendItem className={classes.seat} label={t('seats.legendStandard', { price: priceOf('STANDARD') })} />
        {hasVip && <LegendItem className={`${classes.seat} ${classes.vip}`} label={t('seats.legendVipPrice', { price: priceOf('VIP') })} />}
        <LegendItem className={`${classes.seat} ${classes.selected}`} label={t('seats.legendSelected')} />
        <LegendItem className={`${classes.seat} ${classes.taken}`} label={t('seats.legendTaken')}>
          <IconX size={11} stroke={2.5} aria-hidden="true" />
        </LegendItem>
      </div>
    </div>
  )
}

function LegendItem({ className, label, children }: { className: string; label: string; children?: ReactNode }) {
  return (
    <span className={classes.legendItem}>
      <span className={className}>{children}</span>
      {label}
    </span>
  )
}
