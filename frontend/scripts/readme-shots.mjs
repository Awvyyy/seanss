// the pictures in the README: screenshots of the running site, dressed in browser and phone frames.
// needs the docker copy up (docker compose up -d), then from frontend/:
//   node scripts/readme-shots.mjs            (E2E_CHANNEL=msedge uses the installed Edge, like the e2e test)
// the ticket, payment and door check pages get a made-up booking from page.route, so nothing is bought
// and nothing lands in the database. writes ../docs/images/*.jpg
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(here, '../../docs/images')
const BASE = process.env.SHOTS_BASE_URL ?? 'http://localhost:3000'
const FILM = 17 // Project Hail Mary: a warm poster color, so the film light shows well
fs.mkdirSync(OUT, { recursive: true })

const api = async (url, init = {}) => {
  const res = await fetch(BASE + url, { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } })
  if (!res.ok) throw new Error(`${url} -> ${res.status}`)
  return res.json()
}

// tomorrow in Tallinn, at 9 in the morning: a full day ahead, the first screening an hour away
const tallinn = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tallinn', year: 'numeric', month: '2-digit', day: '2-digit' })
const day = tallinn.format(new Date(Date.now() + 86_400_000))
const clock = Date.parse(`${day}T09:00:00+02:00`)

const { token } = await api('/api/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: process.env.ADMIN_EMAIL ?? 'admin@cinema.local', password: process.env.ADMIN_PASSWORD ?? 'Admin12345' }),
})
const movie = await api(`/api/movies/${FILM}`)
const groups = await api(`/api/movies/${FILM}/screenings?date=${day}`)
// the one in the biggest hall, so the seat map has room to look like a cinema
const pick = groups.flatMap((g) => g.screenings.map((s) => ({ ...s, cinema: g.cinema })))
  .sort((a, b) => b.seatsTotal - a.seatsTotal || b.startsAt.localeCompare(a.startsAt))[0]
const seatMap = await api(`/api/screenings/${pick.id}/seats`)
// two free seats side by side, as close to the middle of the hall as the sales allow
const rows = seatMap.rows
const byCenter = rows.map((r, i) => ({ r, d: Math.abs(i - rows.length * 0.55) })).sort((a, b) => a.d - b.d).map((x) => x.r)
let row, pair
for (const r of byCenter) {
  const c = (r.seats.length - 1) / 2
  const pairs = r.seats.slice(0, -1).map((s, i) => [s, r.seats[i + 1], i])
    .filter(([a, b]) => a.status === 'FREE' && b.status === 'FREE' && a.type === b.type)
    .sort((p, q) => Math.abs(p[2] + 0.5 - c) - Math.abs(q[2] + 0.5 - c))
  if (pairs.length > 0) {
    row = r
    pair = pairs[0]
    break
  }
}
const seats = pair.slice(0, 2).map((s) => ({
  seatId: s.id, rowNo: row.rowNo, seatNo: s.seatNo, type: s.type, priceCents: s.priceCents,
}))
const total = seats.reduce((sum, s) => sum + s.priceCents, 0)
const endsAt = new Date(Date.parse(pick.startsAt) + movie.durationMin * 60_000).toISOString()

const brief = {
  id: movie.id, title: movie.title, posterUrl: movie.posterUrl, ageRating: movie.ageRating,
  durationMin: movie.durationMin, accentColor: movie.accentColor,
}
const booking = (id, extra) => ({
  id, seats, totalCents: total, createdAt: new Date(clock - 120_000).toISOString(),
  expiresAt: new Date(clock + 8 * 60_000).toISOString(), paidAt: null, refundedAt: null, checkedInAt: null,
  ticketCode: null, refundable: true, cardBrand: null, cardLast4: null,
  screening: {
    id: pick.id, startsAt: pick.startsAt, format: pick.format, language: pick.language, subtitles: pick.subtitles,
    movie: brief, cinema: pick.cinema, hallName: pick.hallName,
  },
  ...extra,
})
const pending = booking(9001, { status: 'PENDING' })
const paid = booking(9002, {
  status: 'PAID', ticketCode: 'a7c3f91e-5b2d-4c8e-9f10-3d6e2a8b4c71', paidAt: new Date(clock).toISOString(),
  cardBrand: 'VISA', cardLast4: '4242',
})
const mari = { id: 9100, email: 'mari@example.com', fullName: 'Mari Maasikas', role: 'USER', memberSince: '2026-11-02T10:00:00Z' }
const marko = { ...mari, id: 9101, email: 'marko@example.com', fullName: 'Marko Kask', role: 'STAFF' }
const admit = {
  result: 'ADMIT',
  ticket: {
    bookingId: 9002, shortCode: 'A7C3F91E', status: 'PAID', holderName: mari.fullName, movieTitle: movie.title,
    ageRating: movie.ageRating, format: pick.format, startsAt: pick.startsAt, endsAt, cinemaId: pick.cinema.id,
    cinemaName: pick.cinema.name, hallName: pick.hallName, seats, checkedInAt: null,
  },
}

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined })
const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

async function shoot(url, { phone = false, me, mocks = {}, door, act } = {}) {
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: 2, isMobile: phone, hasTouch: phone, timezoneId: 'Europe/Tallinn', locale: 'en-GB',
  })
  await ctx.addInitScript(([t, door]) => {
    localStorage.setItem('cinema.lang', 'en')
    localStorage.setItem('cinema.cookies', 'ok')
    localStorage.setItem('cinema.token', t)
    if (door) localStorage.setItem('cinema.door', door)
  }, [token, door ?? null])
  const page = await ctx.newPage()
  await page.clock.install({ time: clock })
  if (me) await page.route('**/api/auth/me', (r) => r.fulfill(json(me)))
  for (const [pattern, body] of Object.entries(mocks)) await page.route(pattern, (r) => r.fulfill(json(body)))
  await page.goto(BASE + url, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  if (act) await act(page)
  await page.waitForTimeout(700)
  const png = await page.screenshot()
  await ctx.close()
  return `data:image/png;base64,${png.toString('base64')}`
}

const toSchedule = async (page) => {
  await page.evaluate(() => {
    const el = document.getElementById('schedule')
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 92)
  })
}
const pickSeats = async (page) => {
  for (const s of seats) await page.locator(`button[aria-label^="Row ${s.rowNo}, seat ${s.seatNo} "]`).click()
  await page.getByText('Screen', { exact: true }).scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, -110))
}

console.log(`film ${movie.title}, ${day}, screening ${pick.id}, seats ${seats.map((s) => `${s.rowNo}-${s.seatNo}`).join(' ')}`)
const shots = {
  // a regular customer in the header, not the admin
  home: await shoot('/', { me: mari }),
  film: await shoot(`/movies/${FILM}`, { me: mari }),
  schedule: await shoot(`/movies/${FILM}`, { me: mari, act: toSchedule }),
  seats: await shoot(`/screenings/${pick.id}`, { me: mari, act: pickSeats }),
  checkout: await shoot('/checkout/9001', {
    me: mari, mocks: { '**/api/bookings/9001': pending },
    act: async (page) => {
      await page.getByLabel('Card number').fill('4242 4242 4242 4242')
      await page.getByLabel('Name on card').fill('MARI MAASIKAS')
      await page.getByLabel('Expiry (MM/YY)').fill('12/28')
      await page.getByLabel('CVV').fill('123')
      await page.evaluate(() => (document.activeElement)?.blur())
    },
  }),
  ticket: await shoot('/tickets/9002', { me: mari, mocks: { '**/api/bookings/9002': paid } }),
  staff: await shoot('/staff', {
    me: marko, door: String(pick.cinema.id), mocks: { '**/api/staff/tickets/check': admit },
    act: async (page) => {
      await page.getByLabel('Ticket code').fill('A7C3F91E')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(900)
    },
  }),
  admin: await shoot('/admin/screenings'),
  phoneHome: await shoot('/', { phone: true, me: mari }),
  phoneSchedule: await shoot(`/movies/${FILM}`, { phone: true, me: mari, act: toSchedule }),
  phoneSeats: await shoot(`/screenings/${pick.id}`, { phone: true, me: mari, act: pickSeats }),
  phoneTicket: await shoot('/tickets/9002', { phone: true, me: mari, mocks: { '**/api/bookings/9002': paid } }),
}

// frames ---------------------------------------------------------------------------------------------
const font = fs.readFileSync(path.resolve(here, '../node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2'))
const accent = movie.accentColor ?? '#d28b43'
const css = `
  @font-face { font-family: Onest; font-weight: 100 900; src: url(data:font/woff2;base64,${font.toString('base64')}) format('woff2'); }
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body {
    position: relative; overflow: hidden; font-family: Onest, sans-serif; color: #ededf2;
    background:
      radial-gradient(1100px 700px at 12% -10%, color-mix(in srgb, ${accent} 34%, transparent), transparent 70%),
      radial-gradient(900px 600px at 105% 110%, rgba(226, 35, 47, 0.22), transparent 70%),
      #0b0b0e;
  }
  .browser {
    position: absolute; border-radius: 16px; overflow: hidden; background: #0e0e12;
    border: 1px solid rgba(237, 237, 242, 0.1); box-shadow: 0 50px 100px -30px rgba(0, 0, 0, 0.85);
  }
  .bar { height: 42px; display: flex; align-items: center; gap: 8px; padding: 0 16px; background: #15151a;
    border-bottom: 1px solid rgba(237, 237, 242, 0.07); }
  .dot { width: 12px; height: 12px; border-radius: 50%; background: #34343e; }
  .url { margin-left: 18px; flex: 1; max-width: 520px; height: 26px; border-radius: 8px; background: #1f1f26;
    display: flex; align-items: center; padding: 0 12px; font-size: 13px; font-weight: 500; color: #a2a2ae; }
  .browser img, .phone img { display: block; width: 100%; }
  .phone {
    position: absolute; padding: 10px; border-radius: 54px; background: #17171c;
    border: 1px solid rgba(237, 237, 242, 0.14); box-shadow: 0 50px 90px -24px rgba(0, 0, 0, 0.9);
  }
  .phone .screen { border-radius: 44px; overflow: hidden; }
`
const browserFrame = (src, url, { x, y, w }) =>
  `<div class="browser" style="left:${x}px;top:${y}px;width:${w}px">
     <div class="bar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="url">${url}</span></div>
     <img src="${src}">
   </div>`
const phoneFrame = (src, { x, y, w }) =>
  `<div class="phone" style="left:${x}px;top:${y}px;width:${w}px"><div class="screen"><img src="${src}"></div></div>`

const page = await browser.newPage()
async function compose(name, w, h, body) {
  await page.setViewportSize({ width: w, height: h })
  await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body style="width:${w}px;height:${h}px">${body}</body></html>`,
    { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 86 })
  console.log(`docs/images/${name}.jpg`)
}

await compose('hero', 1760, 1000,
  browserFrame(shots.film, `seanss.eu/movies/${FILM}`, { x: 70, y: 70, w: 1230 })
  + phoneFrame(shots.phoneSchedule, { x: 1130, y: 190, w: 300 })
  + phoneFrame(shots.phoneSeats, { x: 1400, y: 290, w: 300 }))

const page1440 = (name, url) => compose(name, 1600, 1100, browserFrame(shots[name], url, { x: 80, y: 80, w: 1440 }))
await page1440('home', 'seanss.eu')
await page1440('schedule', `seanss.eu/movies/${FILM}`)
await page1440('seats', `seanss.eu/screenings/${pick.id}`)
await page1440('checkout', 'seanss.eu/checkout/9001')
await page1440('ticket', 'seanss.eu/tickets/9002')
await page1440('staff', 'seanss.eu/staff')
await page1440('admin', 'seanss.eu/admin/screenings')

await compose('phones', 1760, 1040, ['phoneHome', 'phoneSchedule', 'phoneSeats', 'phoneTicket']
  .map((k, i) => phoneFrame(shots[k], { x: 45 + i * 430, y: 120, w: 380 })).join(''))

await browser.close()
