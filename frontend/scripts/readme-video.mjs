// the loop on top of the README: an edited walk through Seanss, from the search box to the ticket.
// needs the docker copy up (docker compose up -d), then from frontend/:
//   node scripts/readme-video.mjs            (E2E_CHANNEL=msedge uses the installed Edge, like the e2e test)
// two passes. first the site is recorded with the browser's own screencast, while the script notes where
// the mouse was, when it clicked and which part of the page each step is about. then every frame of the
// video is drawn on a canvas in the same browser: the title card, the window on a background, a camera that
// moves in on the part that matters, captions, clicks and the pointer. the frames are packed into an
// animated WebP by hand, so no ffmpeg needed. like readme-shots, the booking and the payment are
// page.route fakes: nothing is bought and nothing lands in the database. writes ../docs/images/demo.webp
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(here, '../../docs/images/demo.webp')
const BASE = process.env.SHOTS_BASE_URL ?? 'http://localhost:3000'
const FILM = 17 // Project Hail Mary, same film as the screenshots
const VW = 1280 // the site as recorded, in page pixels
const VH = 800
const DPR = 1.5 // enough detail for the camera to move in
const W = 1280 // the video
const H = 720
const FPS = 20
const QUALITY = Number(process.env.VIDEO_QUALITY ?? 0.8)

const api = async (url, init = {}) => {
  const res = await fetch(BASE + url, { ...init, headers: { 'Content-Type': 'application/json', ...init.headers } })
  if (!res.ok) throw new Error(`${url} -> ${res.status}`)
  return res.json()
}

// tomorrow in Tallinn at 9 in the morning, like the screenshots: the whole day still ahead
const tallinn = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tallinn', year: 'numeric', month: '2-digit', day: '2-digit' })
const day = tallinn.format(new Date(Date.now() + 86_400_000))
const clock = Date.parse(`${day}T09:00:00+02:00`)

const { token } = await api('/api/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: process.env.ADMIN_EMAIL ?? 'admin@cinema.local', password: process.env.ADMIN_PASSWORD ?? 'Admin12345' }),
})
const movie = await api(`/api/movies/${FILM}`)
const groups = await api(`/api/movies/${FILM}/screenings?date=${day}`)
const firstOfDay = groups.flatMap((g) => g.screenings.map((s) => s.startsAt)).sort()[0]
const pick = groups.flatMap((g) => g.screenings.map((s) => ({ ...s, cinema: g.cinema })))
  .sort((a, b) => b.seatsTotal - a.seatsTotal || b.startsAt.localeCompare(a.startsAt))[0]
const seatMap = await api(`/api/screenings/${pick.id}/seats`)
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
const booking = {
  id: 9001, status: 'PENDING', seats, totalCents: total, createdAt: new Date(clock).toISOString(),
  expiresAt: new Date(clock + 10 * 60_000).toISOString(), paidAt: null, refundedAt: null, checkedInAt: null,
  ticketCode: null, refundable: true, cardBrand: null, cardLast4: null,
  screening: {
    id: pick.id, startsAt: pick.startsAt, format: pick.format, language: pick.language, subtitles: pick.subtitles,
    movie: {
      id: movie.id, title: movie.title, posterUrl: movie.posterUrl, ageRating: movie.ageRating,
      durationMin: movie.durationMin, accentColor: movie.accentColor,
    },
    cinema: pick.cinema, hallName: pick.hallName,
  },
}
let paid = null
const mari = { id: 9100, email: 'mari@example.com', fullName: 'Mari Maasikas', role: 'USER', memberSince: '2026-11-02T10:00:00Z' }
console.log(`film ${movie.title}, ${day}, screening ${pick.id}, seats ${seats.map((s) => `${s.rowNo}-${s.seatNo}`).join(' ')}`)

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined })
const ctx = await browser.newContext({
  viewport: { width: VW, height: VH }, deviceScaleFactor: DPR, timezoneId: 'Europe/Tallinn', locale: 'en-GB',
})
await ctx.addInitScript((t) => {
  localStorage.setItem('cinema.lang', 'en')
  localStorage.setItem('cinema.cookies', 'ok')
  localStorage.setItem('cinema.token', t)
}, token)

const json = (body) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
await ctx.route('**/api/auth/me', (r) => r.fulfill(json(mari)))
// search counts "next screening" from the real clock, the page from the fake one: make them agree
await ctx.route('**/api/movies/search?**', async (r) => {
  const res = await r.fetch()
  const hits = (await res.json()).map((h) => (h.id === FILM ? { ...h, nextScreening: firstOfDay } : h))
  return r.fulfill({ response: res, json: hits })
})
await ctx.route('**/api/bookings/my', (r) => r.fulfill(json(paid ? [paid] : [])))
await ctx.route('**/api/bookings', (r) => (r.request().method() === 'POST' ? r.fulfill(json(booking)) : r.continue()))
await ctx.route('**/api/bookings/9001', (r) => r.fulfill(json(paid ?? booking)))
await ctx.route('**/api/bookings/9001/pay', (r) => {
  paid = {
    ...booking, status: 'PAID', paidAt: new Date(clock + 40_000).toISOString(), cardBrand: 'VISA', cardLast4: '4242',
    ticketCode: 'a7c3f91e-5b2d-4c8e-9f10-3d6e2a8b4c71',
  }
  return r.fulfill(json(paid))
})

const page = await ctx.newPage()
await page.clock.install({ time: clock })
await page.goto(BASE + '/', { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)

// the billboard turns every 5.6 s. start right after a turn, so the home part doesn't cross the next one
const first = await page.locator('.title-xl').first().innerText()
await page.waitForFunction((t) => [...document.querySelectorAll('.title-xl')].every((e) => e.textContent !== t), first,
  { timeout: 15_000 })
await page.waitForTimeout(1300)

// recording ---------------------------------------------------------------------------------------
const now = () => Date.now() / 1000
const marks = {} // when each step happened
const spots = {} // the part of the page each step is about, in page pixels
const mouse = [] // where the pointer was over time, drawn later at any zoom
const clicks = []
const mark = (name) => { marks[name] = now() }

let at = { x: 1010, y: 560 }
await page.mouse.move(at.x, at.y)
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
async function glide(x, y, ms = 650) {
  const from = at
  const start = Date.now()
  for (;;) {
    const t = Math.min(1, (Date.now() - start) / ms)
    const e = ease(t)
    at = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e }
    await page.mouse.move(at.x, at.y)
    mouse.push({ t: now(), ...at })
    if (t === 1) break
    await page.waitForTimeout(12)
  }
}
async function click(locator, ms) {
  const b = await locator.boundingBox()
  await glide(Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2), ms)
  await page.waitForTimeout(140)
  clicks.push({ t: now(), ...at })
  await page.mouse.down()
  await page.waitForTimeout(90)
  await page.mouse.up()
}
async function scrollTo(y, ms = 750) {
  const from = await page.evaluate(() => scrollY)
  const start = Date.now()
  for (;;) {
    const t = Math.min(1, (Date.now() - start) / ms)
    await page.evaluate((v) => window.scrollTo(0, v), Math.round(from + (y - from) * ease(t)))
    if (t === 1) break
    await page.waitForTimeout(12)
  }
}
// one box around several things (locators or boxes), padded, kept under the sticky header
async function around(things, pad = 28) {
  const boxes = []
  for (const th of things) {
    const b = typeof th.boundingBox === 'function' ? await th.boundingBox() : th
    if (!b) throw new Error(`nothing to frame: ${th}`)
    boxes.push(b)
  }
  const x0 = Math.max(0, Math.min(...boxes.map((b) => b.x)) - pad)
  const y0 = Math.max(70, Math.min(...boxes.map((b) => b.y)) - pad)
  const x1 = Math.min(VW, Math.max(...boxes.map((b) => b.x + b.width)) + pad)
  const y1 = Math.min(VH, Math.max(...boxes.map((b) => b.y + b.height)) + pad)
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

const cdp = await ctx.newCDPSession(page)
const frames = []
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  frames.push({ t: metadata.timestamp ?? now(), data })
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
})
const urls = [{ t: 0, url: page.url() }]
page.on('framenavigated', (f) => { if (f === page.mainFrame()) urls.push({ t: now(), url: f.url() }) })
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: VW * DPR, maxHeight: VH * DPR, everyNthFrame: 1 })
mark('start')
await page.waitForTimeout(600)

// 1. look the film up in the header search
const search = page.getByRole('textbox', { name: 'Find a film' })
const sb = await search.boundingBox()
spots.search = { x: sb.x - 170, y: 0, w: sb.width + 350, h: 205 }
mark('search')
await click(search, 750)
await page.waitForTimeout(200)
await page.keyboard.type('hail', { delay: 120 })
const hit = page.locator('.search-hit').first()
await hit.waitFor()
await page.waitForTimeout(650)
await click(hit, 500)
mark('toFilm')

// 2. the film page, down to the showtimes: rest on a row for its hover card, then take the next screening
await page.locator('#schedule').waitFor()
await page.waitForTimeout(1400)
mark('scroll')
await scrollTo(await page.evaluate(() => document.getElementById('schedule').getBoundingClientRect().top + scrollY - 84))
const sched = await page.locator('#schedule').boundingBox()
spots.schedule = await around([{ ...sched, height: Math.min(sched.height, 560) }], 12)
await page.waitForTimeout(350)
const other = page.locator(`a.slot-row:not([href="/screenings/${pick.id}"])`).first()
const ob = await other.boundingBox()
await glide(Math.round(ob.x + ob.width * 0.35), Math.round(ob.y + ob.height / 2), 800)
await page.waitForTimeout(1500)
await click(page.locator(`a[href="/screenings/${pick.id}"]`).first(), 700)
mark('toSeats')

// 3. seats
const seatButton = (s) => page.locator(`button[aria-label^="Row ${s.rowNo}, seat ${s.seatNo} "]`)
await seatButton(seats[0]).waitFor()
const go = page.locator('button:visible', { hasText: 'Continue to payment' }).first()
const hall = await page.evaluate(() => {
  const r = [...document.querySelectorAll('button[aria-label^="Row "]')].map((b) => b.getBoundingClientRect())
  const x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top))
  return { x, y, width: Math.max(...r.map((b) => b.right)) - x, height: Math.max(...r.map((b) => b.bottom)) - y }
})
spots.seats = await around([hall, page.getByText('Screen', { exact: true }), go], 30)
await page.waitForTimeout(700)
await click(seatButton(seats[0]), 800)
await page.waitForTimeout(350)
await click(seatButton(seats[1]), 300)
await page.waitForTimeout(600)
await click(go, 750)
mark('toCheckout')

// 4. payment with the test card that always goes through, typed faster in the edit
const number = page.getByLabel('Card number')
await number.waitFor()
const pay = page.getByRole('button', { name: /^Pay / })
spots.checkout = await around([page.getByText('Your order', { exact: true }), number, pay], 30)
await page.waitForTimeout(700)
await click(number, 650)
mark('typing')
await page.keyboard.type('4242424242424242', { delay: 45 })
await click(page.getByLabel('Name on card'), 350)
await page.keyboard.type('MARI MAASIKAS', { delay: 45 })
await click(page.getByLabel('Expiry (MM/YY)'), 350)
await page.keyboard.type('1228', { delay: 60 })
await click(page.getByLabel('CVV'), 300)
await page.keyboard.type('123', { delay: 60 })
mark('typed')
await page.waitForTimeout(250)
await click(pay, 600)

// 5. the note that the payment went through, then the ticket
await page.waitForURL('**/tickets/9001')
mark('ticket')
const note = page.locator('.mantine-Notification-root', { hasText: 'Payment went through' })
await note.waitFor()
mark('note')
spots.ticket = await around([
  page.getByRole('heading', { name: /^Ticket/ }).first(), page.getByText('Show this QR code'),
  page.getByRole('button', { name: 'Add to calendar' }),
], 30)
await page.waitForTimeout(400) // it slides in, measure it once it's in place
spots.note = await around([note], 40)
await page.waitForTimeout(4600)
mark('end')
await cdp.send('Page.stopScreencast')
await ctx.close()
console.log(`${frames.length} screencast frames over ${(marks.end - marks.start).toFixed(1)} s`)

// the edit ----------------------------------------------------------------------------------------
// title card, the recording (typing sped up), the title card again. the loop ends on the very picture it
// starts with, so the seam doesn't show
const INTRO = 2
const OUTRO = 2.6
const segs = [[marks.start, marks.typing, 1], [marks.typing, marks.typed, 1.8], [marks.typed, marks.end, 1]]
  .map(([a, b, speed]) => ({ a, b, speed }))
let D = 0
for (const s of segs) {
  s.o = D
  D += (s.b - s.a) / s.speed
}
const srcAt = (t) => { // recording time at a moment of the main part
  for (const s of segs) if (t <= s.o + (s.b - s.a) / s.speed) return s.a + Math.max(0, t - s.o) * s.speed
  return marks.end
}
const outAt = (src) => { // and back: when a moment of the recording plays, in video time
  for (const s of segs) if (src <= s.b) return INTRO + s.o + Math.max(0, src - s.a) / s.speed
  return INTRO + D
}
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const lerp = (a, b, e) => a + (b - a) * e

// the window on the stage, and the page inside it scaled by K. it sits high, the strip under it is the
// captions' place
const WW = 936
const K = WW / VW
const BAR = 30
const WH = VH * K + BAR
const WX = (W - WW) / 2
const WY = 22
const CAP = 84
const FULL = { cx: W / 2, cy: H / 2, z: 1 }
// a camera that frames a part of the page above the caption strip, never past the window sides once it's
// zoomed enough to fill the picture. under the window it may show the stage, the caption sits there
const frame = (r, zmax = 1.9) => {
  const sx = WX + r.x * K, sy = WY + BAR + r.y * K, sw = r.w * K, sh = r.h * K
  const z = clamp(Math.min(W / (sw * 1.08), (H - CAP) / (sh * 1.08)), 1, zmax)
  const hw = W / 2 / z, hh = H / 2 / z, cap = CAP / z
  const cx = WW >= 2 * hw ? clamp(sx + sw / 2, WX + hw, WX + WW - hw) : WX + WW / 2
  const bottom = WY + WH + cap
  const cy = bottom - WY >= 2 * hh ? clamp(sy + sh / 2 + cap / 2, WY + hh, bottom - hh) : (WY + bottom) / 2
  return { cx, cy, z }
}
// most moves ride along with a page change, when the whole picture changes anyway
const moves = [
  { t: outAt(marks.search), to: frame(spots.search), d: 0.8 },
  { t: outAt(marks.toFilm), to: FULL, d: 0.7 },
  { t: outAt(marks.scroll), to: frame(spots.schedule), d: 0.85 },
  { t: outAt(marks.toSeats) + 0.05, to: frame(spots.seats), d: 0.7 },
  { t: outAt(marks.toCheckout) + 0.05, to: frame(spots.checkout), d: 0.7 },
  { t: outAt(marks.note), to: frame(spots.note, 2), d: 0.75 },
  { t: outAt(marks.note) + 1.7, to: frame(spots.ticket), d: 0.9 },
  { t: INTRO + D - 0.9, to: FULL, d: 0.8 },
]
const camAt = (t) => {
  let cur = FULL
  for (const m of moves) {
    if (t < m.t) break
    const e = ease(clamp((t - m.t) / m.d))
    const from = m.from ?? cur
    cur = { cx: lerp(from.cx, m.to.cx, e), cy: lerp(from.cy, m.to.cy, e), z: Math.exp(lerp(Math.log(from.z), Math.log(m.to.z), e)) }
  }
  return cur
}
// each move starts from wherever the camera is at that moment, even halfway through the one before
for (const m of moves) m.from = camAt(m.t - 1e-6)

const captions = [
  ['Find a film', marks.search - 0.3, marks.toFilm + 0.7],
  ['Pick a showtime', marks.scroll, marks.toSeats],
  ['Choose seats', marks.toSeats + 0.5, marks.toCheckout],
  ['Pay with a test card', marks.toCheckout + 0.5, marks.note + 1.5],
  ['Get your ticket', marks.note + 1.9, marks.end - 0.8],
].map(([text, a, b], i) => ({ text, n: i + 1, a: outAt(a), b: outAt(b) }))
const captionAt = (t) => {
  for (const c of captions) {
    if (t < c.a || t > c.b + 0.25) continue
    const e = ease(clamp((t - c.a) / 0.35))
    return { text: c.text, n: c.n, a: e * (1 - clamp((t - c.b) / 0.25)), dy: 10 * (1 - e) }
  }
  return null
}
const pointerAt = (src) => {
  if (src <= mouse[0].t) return { x: mouse[0].x, y: mouse[0].y }
  let i = 0
  while (i + 1 < mouse.length && mouse[i + 1].t <= src) i++
  const p = mouse[i], q = mouse[i + 1]
  if (!q) return { x: p.x, y: p.y }
  const e = clamp((src - p.t) / (q.t - p.t))
  return { x: lerp(p.x, q.x, e), y: lerp(p.y, q.y, e) }
}
const urlAt = (src) => urls.filter((u) => u.t <= src).at(-1).url.replace(/^https?:\/\/[^/]+/, 'seanss.eu').replace(/\/$/, '')

const states = []
const ripples = clicks.map((c) => ({ ...c, at: outAt(c.t) }))
let keyed = { in: false, out: false }
for (let f = 0, fi = 0, n = Math.round((INTRO + D + OUTRO) * FPS); f < n; f++) {
  const t = f / FPS
  const src = t < INTRO ? marks.start : t >= INTRO + D ? marks.end : srcAt(t - INTRO)
  while (fi + 1 < frames.length && frames[fi + 1].t <= src) fi++
  const out = t - INTRO - D
  const enter = ease(clamp((t - 1.2) / 0.8))
  const leave = ease(clamp(out / 0.7))
  const win = out >= 0
    ? { a: 1 - leave, dy: 24 * leave, s: 1 - 0.03 * leave }
    : { a: enter, dy: 36 * (1 - enter), s: 0.965 + 0.035 * enter }
  // the card's three lines: gone together at the start, back one after another at the end
  const part = (delay) => {
    const e = out >= 0 ? ease(clamp((out - delay) / 0.5)) : 1 - ease(clamp((t - 1.2) / 0.5))
    return { a: e, dy: out >= 0 ? 14 * (1 - e) : -10 * (1 - e) }
  }
  const card = t < 1.7 || out > 0.3 ? { logo: part(0.35), tag: part(0.5), url: part(0.6) } : null
  // a whole frame once a fade is over: its last steps are too faint to count as a change, and would stay
  // behind as a ghost of the page
  let key = false
  if (!keyed.in && t >= INTRO) key = keyed.in = true
  if (!keyed.out && out >= 0.75) key = keyed.out = true
  states.push({
    key, frame: fi, cam: camAt(t), win, card, url: urlAt(src), caption: captionAt(t),
    cursor: { ...pointerAt(src), press: clicks.some((c) => src >= c.t && src - c.t < 0.11) },
    ripples: ripples.filter((r) => t >= r.at && t < r.at + 0.5).map((r) => ({ x: r.x, y: r.y, p: (t - r.at) / 0.5 })),
  })
}

// drawing and packing -------------------------------------------------------------------------------
// each frame after the first only carries what changed since the viewer last saw it, the way video codecs
// do it: the colors of a box around the change (lossy, taken from the real picture, so the edges stay
// clean) plus a lossless mask that says which 8x8 blocks of that box to paint. changes far apart go out as
// separate boxes a few ms apart instead of one huge box. camera moves and page changes are whole frames
const font = fs.readFileSync(path.resolve(here, '../node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2'))
const packer = await browser.newPage()
await packer.evaluate(async ({ font, W, H, WX, WY, WW, WH, BAR, K, VH, accent }) => {
  const face = new FontFace('Onest', `url(data:font/woff2;base64,${font})`, { weight: '100 900' })
  await face.load()
  document.fonts.add(face)
  const canvas = new OffscreenCanvas(W, H)
  const g = canvas.getContext('2d', { willReadFrequently: true })
  const BW = W / 8, BH = H / 8
  let ref = null
  let src = null

  // the logo from favicon.svg, as paths so it stays sharp at any size
  const ticket = new Path2D('M5 4h16a3 3 0 0 1 3 3v3.2a2.8 2.8 0 0 0 0 5.6V19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-3.2a2.8 2.8 0 0 0 0-5.6V7a3 3 0 0 1 3-3Z')
  const play = new Path2D('M11 9.2v7.6l6-3.8-6-3.8Z')
  const arrow = new Path2D('M3 2.5v19l5.2-4.8 3.6 8 3.3-1.5-3.6-7.8h7.2z')
  // the stage behind the window: the film's own color top left, the brand red bottom right
  const bg = new OffscreenCanvas(W, H)
  const b = bg.getContext('2d')
  b.fillStyle = '#0b0b0e'
  b.fillRect(0, 0, W, H)
  const glow = (x, y, r, color) => {
    const gr = b.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, color)
    gr.addColorStop(1, 'rgb(0 0 0 / 0)')
    b.fillStyle = gr
    b.fillRect(0, 0, W, H)
  }
  glow(W * 0.12, -H * 0.15, 900, `color-mix(in srgb, ${accent} 30%, transparent)`)
  glow(W * 1.05, H * 1.12, 820, 'rgb(226 35 47 / 0.2)')

  const drawWindow = (s) => {
    g.save()
    g.globalAlpha = s.win.a
    const mx = WX + WW / 2, my = WY + WH / 2
    g.translate(mx, my + s.win.dy)
    g.scale(s.win.s, s.win.s)
    g.translate(-mx, -my)
    g.save()
    g.shadowColor = 'rgb(0 0 0 / 0.7)'
    g.shadowBlur = 50
    g.shadowOffsetY = 22
    g.fillStyle = '#0e0e12'
    g.beginPath()
    g.roundRect(WX, WY, WW, WH, 12)
    g.fill()
    g.restore()
    g.save()
    g.beginPath()
    g.roundRect(WX, WY, WW, WH, 12)
    g.clip()
    g.fillStyle = '#15151a'
    g.fillRect(WX, WY, WW, BAR)
    g.fillStyle = '#34343e'
    for (const x of [16, 31, 46]) {
      g.beginPath()
      g.arc(WX + x, WY + BAR / 2, 4.5, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = '#1f1f26'
    g.beginPath()
    g.roundRect(WX + 66, WY + 6, 360, BAR - 12, 6)
    g.fill()
    g.fillStyle = '#a2a2ae'
    g.font = '500 10px Onest'
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(s.url, WX + 76, WY + BAR / 2 + 0.5)
    g.fillStyle = 'rgb(237 237 242 / 0.07)'
    g.fillRect(WX, WY + BAR - 1, WW, 1)
    g.imageSmoothingQuality = 'high'
    g.drawImage(src, WX, WY + BAR, WW, VH * K)
    const P = (x, y) => [WX + x * K, WY + BAR + y * K]
    for (const r of s.ripples) {
      const e = 1 - (1 - r.p) ** 3
      const [x, y] = P(r.x, r.y)
      g.beginPath()
      g.arc(x, y, (8 + 26 * e) * K, 0, Math.PI * 2)
      g.fillStyle = `rgb(255 255 255 / ${0.16 * (1 - r.p)})`
      g.fill()
      g.lineWidth = 2 * K
      g.strokeStyle = `rgb(255 255 255 / ${0.7 * (1 - r.p)})`
      g.stroke()
    }
    const [x, y] = P(s.cursor.x, s.cursor.y)
    g.save()
    g.translate(x, y)
    const sc = K * 1.2 * (s.cursor.press ? 0.84 : 1)
    g.scale(sc, sc)
    g.translate(-3, -2)
    g.shadowColor = 'rgb(0 0 0 / 0.5)'
    g.shadowBlur = 4
    g.shadowOffsetY = 1.5
    g.fillStyle = '#fff'
    g.fill(arrow)
    g.shadowColor = 'transparent'
    g.lineWidth = 1.6
    g.lineJoin = 'round'
    g.strokeStyle = '#0b0b0e'
    g.stroke(arrow)
    g.restore()
    g.restore()
    g.strokeStyle = 'rgb(237 237 242 / 0.12)'
    g.lineWidth = 1
    g.beginPath()
    g.roundRect(WX + 0.5, WY + 0.5, WW - 1, WH - 1, 12)
    g.stroke()
    g.restore()
  }
  const drawCard = (c) => {
    g.save()
    g.textBaseline = 'middle'
    g.font = '800 66px Onest'
    const word = g.measureText('Seanss').width
    const icon = 66, gap = 16, x0 = W / 2 - (icon + gap + word) / 2, y = H / 2 - 40
    g.globalAlpha = c.logo.a
    g.save()
    g.translate(x0, y - icon / 2 + c.logo.dy)
    g.scale(icon / 26, icon / 26)
    g.fillStyle = '#e2232f'
    g.fill(ticket)
    g.fillStyle = '#fff'
    g.fill(play)
    g.restore()
    g.fillStyle = '#ededf2'
    g.textAlign = 'left'
    g.fillText('Seanss', x0 + icon + gap, y + 4 + c.logo.dy)
    g.textAlign = 'center'
    g.globalAlpha = c.tag.a
    g.font = '500 22px Onest'
    g.fillStyle = '#a2a2ae'
    g.fillText('Every screening in Tallinn cinemas in one place', W / 2, H / 2 + 28 + c.tag.dy)
    g.globalAlpha = c.url.a
    g.font = '600 15px Onest'
    g.letterSpacing = '0.08em'
    g.fillStyle = '#ededf2'
    g.fillText('SEANSS.EU', W / 2, H / 2 + 74 + c.url.dy)
    g.restore()
  }
  // a step number and a few words, on a frosted pill at the bottom
  const drawCaption = (c) => {
    g.save()
    g.font = '600 17px Onest'
    const tw = g.measureText(c.text).width
    const h = 42, dot = 24, w = 9 + dot + 11 + tw + 18
    const x = W / 2 - w / 2, y = H - 26 - h + c.dy
    g.globalAlpha = c.a
    g.save()
    g.beginPath()
    g.roundRect(x, y, w, h, h / 2)
    g.clip()
    g.filter = 'blur(14px)'
    g.drawImage(canvas, x - 30, y - 30, w + 60, h + 60, x - 30, y - 30, w + 60, h + 60)
    g.filter = 'none'
    g.fillStyle = 'rgb(16 16 21 / 0.72)'
    g.fillRect(x, y, w, h)
    g.restore()
    g.strokeStyle = 'rgb(237 237 242 / 0.14)'
    g.lineWidth = 1
    g.beginPath()
    g.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, h / 2)
    g.stroke()
    g.fillStyle = '#e2232f'
    g.beginPath()
    g.arc(x + 9 + dot / 2, y + h / 2, dot / 2, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#fff'
    g.font = '700 13px Onest'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(c.n), x + 9 + dot / 2, y + h / 2 + 0.5)
    g.fillStyle = '#ededf2'
    g.font = '600 17px Onest'
    g.textAlign = 'left'
    g.fillText(c.text, x + 9 + dot + 11, y + h / 2 + 1)
    g.restore()
  }

  const b64 = async (blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(s)
  }
  const crop = (x, y, w, h) => {
    const c = new OffscreenCanvas(w, h)
    c.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, w, h)
    return c
  }
  // groups of changed blocks, near ones (three blocks apart) counted as one. at most three per frame
  const groups = (changed) => {
    const seen = new Uint8Array(BW * BH)
    const boxes = []
    for (let i = 0; i < changed.length; i++) {
      if (!changed[i] || seen[i]) continue
      const box = { x0: BW, y0: BH, x1: -1, y1: -1 }
      const stack = [i]
      seen[i] = 1
      while (stack.length) {
        const j = stack.pop()
        const bx = j % BW, by = (j / BW) | 0
        box.x0 = Math.min(box.x0, bx); box.y0 = Math.min(box.y0, by)
        box.x1 = Math.max(box.x1, bx); box.y1 = Math.max(box.y1, by)
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const nx = bx + dx, ny = by + dy, k = ny * BW + nx
            if (nx >= 0 && ny >= 0 && nx < BW && ny < BH && changed[k] && !seen[k]) {
              seen[k] = 1
              stack.push(k)
            }
          }
        }
      }
      boxes.push(box)
    }
    const area = (q) => (q.x1 - q.x0 + 1) * (q.y1 - q.y0 + 1)
    const join = (p, q) => ({ x0: Math.min(p.x0, q.x0), y0: Math.min(p.y0, q.y0), x1: Math.max(p.x1, q.x1), y1: Math.max(p.y1, q.y1) })
    while (boxes.length > 3) {
      let best = null
      for (let p = 0; p < boxes.length; p++) {
        for (let q = p + 1; q < boxes.length; q++) {
          const cost = area(join(boxes[p], boxes[q])) - area(boxes[p]) - area(boxes[q])
          if (!best || cost < best.cost) best = { p, q, cost }
        }
      }
      boxes[best.p] = join(boxes[best.p], boxes[best.q])
      boxes.splice(best.q, 1)
    }
    return boxes
  }

  window.packFrame = async (s, jpeg, quality) => {
    if (jpeg) {
      src?.close()
      src = await createImageBitmap(new Blob([Uint8Array.from(atob(jpeg), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }))
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.fillStyle = '#0b0b0e'
    g.fillRect(0, 0, W, H)
    g.setTransform(s.cam.z, 0, 0, s.cam.z, W / 2 - s.cam.cx * s.cam.z, H / 2 - s.cam.cy * s.cam.z)
    g.drawImage(bg, 0, 0)
    if (s.win.a > 0) drawWindow(s)
    g.setTransform(1, 0, 0, 1, 0, 0)
    if (s.card) drawCard(s.card)
    if (s.caption) drawCaption(s.caption)

    const px = g.getImageData(0, 0, W, H).data
    const whole = async () => {
      ref = px.slice()
      return { full: await b64(await canvas.convertToBlob({ type: 'image/webp', quality })) }
    }
    if (!ref || s.key) return whole()
    // changed = differs from what the viewer has by more than 3 levels. coarser and a slow fade
    // shows up as visible 8x8 steps
    const changed = new Uint8Array(BW * BH)
    let count = 0
    for (let by = 0; by < BH; by++) {
      for (let bx = 0; bx < BW; bx++) {
        let hit = false
        for (let y = by * 8; y < by * 8 + 8 && !hit; y++) {
          for (let x = bx * 8, o = (y * W + x) * 4; x < bx * 8 + 8; x++, o += 4) {
            if (Math.abs(px[o] - ref[o]) > 3 || Math.abs(px[o + 1] - ref[o + 1]) > 3 || Math.abs(px[o + 2] - ref[o + 2]) > 3) {
              hit = true
              break
            }
          }
        }
        if (hit) {
          changed[by * BW + bx] = 1
          count++
        }
      }
    }
    if (count === 0) return null
    if (count > changed.length * 0.4) return whole()
    const patches = []
    for (const q of groups(changed)) {
      const x = q.x0 * 8, y = q.y0 * 8, w = (q.x1 - q.x0 + 1) * 8, h = (q.y1 - q.y0 + 1) * 8
      const mask = new ImageData(w, h)
      const m = mask.data
      for (let yy = 0; yy < h; yy++) {
        for (let xx = 0; xx < w; xx++) {
          const sx = x + xx, sy = y + yy, p = (yy * w + xx) * 4, o = (sy * W + sx) * 4
          const a = changed[(sy >> 3) * BW + (sx >> 3)] ? 255 : 0
          m[p] = m[p + 1] = m[p + 2] = a
          m[p + 3] = 255
          if (a) ref.set(px.subarray(o, o + 4), o)
        }
      }
      const mc = new OffscreenCanvas(w, h)
      mc.getContext('2d').putImageData(mask, 0, 0)
      patches.push({
        x, y, w, h,
        color: await b64(await crop(x, y, w, h).convertToBlob({ type: 'image/webp', quality })),
        mask: await b64(await mc.convertToBlob({ type: 'image/webp', quality: 1 })),
      })
    }
    return { patches }
  }
}, { font: font.toString('base64'), W, H, WX, WY, WW, WH, BAR, K, VH, accent: movie.accentColor ?? '#d28b43' })

const step = Math.round(1000 / FPS)
const shown = [] // { kind, x, y, w, h, ms, blend, ... } in the order they play
let sent = -1
for (const s of states) {
  const jpeg = s.frame !== sent ? frames[s.frame].data : null
  sent = s.frame
  const f = await packer.evaluate(([st, j, q]) => window.packFrame(st, j, q), [s, jpeg, QUALITY])
  if (!f) shown.at(-1).ms += step
  else if (f.full) shown.push({ kind: 'full', x: 0, y: 0, w: W, h: H, ms: step, blend: false, data: f.full })
  else {
    // a few boxes in one tick: 17 ms each (browsers stretch anything at 10 ms or under to 100 ms), the last
    // one takes the rest of the tick
    f.patches.forEach((p, i) => shown.push({
      kind: 'patch', ...p, blend: true, ms: i < f.patches.length - 1 ? 17 : step - 17 * (f.patches.length - 1),
    }))
  }
}
await browser.close()

// the WebP container: VP8X + ANIM + one ANMF per frame, the bitstreams taken from the browser's own WebPs
const u24 = (n) => Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255])
const chunk = (id, payload) => {
  const head = Buffer.alloc(8)
  head.write(id, 0, 'ascii')
  head.writeUInt32LE(payload.length, 4)
  return Buffer.concat([head, payload, Buffer.alloc(payload.length & 1)])
}
const chunksOf = (b64) => {
  const webp = Buffer.from(b64, 'base64')
  const found = {}
  for (let o = 12; o < webp.length;) {
    const id = webp.toString('ascii', o, o + 4)
    const size = webp.readUInt32LE(o + 4)
    found[id] = { whole: webp.subarray(o, o + 8 + size + (size & 1)), payload: webp.subarray(o + 8, o + 8 + size) }
    o += 8 + size + (size & 1)
  }
  return found
}
const frameData = (f) => {
  if (f.kind === 'full') {
    const c = chunksOf(f.data)
    return Buffer.concat([c.ALPH?.whole ?? Buffer.alloc(0), c['VP8 '].whole])
  }
  // ALPH with compression 1 = a lossless image stream without its 5 byte header, alpha in the green channel
  const mask = chunksOf(f.mask).VP8L
  if (!mask) throw new Error('the browser gave a lossy mask, expected lossless at quality 1')
  return Buffer.concat([chunk('ALPH', Buffer.concat([Buffer.from([1]), mask.payload.subarray(5)])), chunksOf(f.color)['VP8 '].whole])
}
const body = Buffer.concat([
  chunk('VP8X', Buffer.concat([Buffer.from([0x12, 0, 0, 0]), u24(W - 1), u24(H - 1)])), // alpha + animation
  chunk('ANIM', Buffer.from([0, 0, 0, 0, 0, 0])), // loop forever
  ...shown.map((f) => chunk('ANMF', Buffer.concat([
    u24(f.x / 2), u24(f.y / 2), u24(f.w - 1), u24(f.h - 1), u24(f.ms), Buffer.from([f.blend ? 0 : 2]), frameData(f),
  ]))),
])
const head = Buffer.alloc(12)
head.write('RIFF', 0, 'ascii')
head.writeUInt32LE(body.length + 4, 4)
head.write('WEBP', 8, 'ascii')
fs.writeFileSync(OUT, Buffer.concat([head, body]))
const seconds = shown.reduce((sum, f) => sum + f.ms, 0) / 1000
const kb = (k) => Math.round(shown.filter((f) => f.kind === k).reduce((sum, f) => sum + frameData(f).length, 0) / 1024)
console.log(`full frames ${shown.filter((f) => f.kind === 'full').length} (${kb('full')} KB), boxes ${shown.filter((f) => f.kind === 'patch').length} (${kb('patch')} KB)`)
console.log(`docs/images/demo.webp: ${shown.length} frames, ${seconds.toFixed(1)} s, ${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB`)
