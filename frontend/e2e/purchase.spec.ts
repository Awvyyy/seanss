import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

// the whole road of one customer: sign up, pick a film and two seats, pay, get the QR ticket,
// return it, take their data with them and delete the account. leaves nothing behind but an
// anonymous refunded booking, so it can run against any copy of the site again and again

const tallinnDate = (offsetDays: number) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tallinn' }).format(new Date(Date.now() + offsetDays * 86_400_000))

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('cinema.lang', 'en')
    localStorage.setItem('cinema.cookies', 'ok')
  })
})

test('a customer buys a ticket and gets their money back', async ({ page, request }) => {
  const email = `e2e-${Date.now()}@example.test`
  const password = 'Kino2026pass'
  const name = 'Kati Karu'

  // tomorrow: refunds close 2 hours before the start, so a screening tomorrow can always be returned
  const day = tallinnDate(1)
  const films = await (await request.get(`/api/movies?date=${day}`)).json() as { id: number; title: string; screeningCount: number }[]
  const film = films.find((f) => f.screeningCount > 0)
  expect(film, `no screenings on ${day}`).toBeTruthy()

  await test.step('sign up', async () => {
    await page.goto('/register')
    await page.getByLabel('Full name').fill(name)
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Sign up' }).click()
    await expect(page.getByRole('button', { name })).toBeVisible()
  })

  await test.step('open the film and pick a screening', async () => {
    await page.goto(`/movies/${film!.id}?date=${day}`)
    await expect(page.getByRole('heading', { level: 1, name: film!.title })).toBeVisible()
    await expect(page).toHaveTitle(`${film!.title} · Seanss`)
    await page.locator('#schedule a[href^="/screenings/"]').first().click()
    await expect(page).toHaveURL(/\/screenings\/\d+$/)
  })

  await test.step('choose two free seats', async () => {
    const free = page.getByRole('button', { name: /^Row \d+, seat \d+ · €/, pressed: false })
    await free.first().click()
    await free.first().click()
    await expect(page.getByRole('button', { pressed: true })).toHaveCount(2)
    await page.getByRole('button', { name: 'Continue to payment' }).click()
    await expect(page).toHaveURL(/\/checkout\/\d+$/)
  })

  await test.step('pay by card', async () => {
    await page.getByLabel('Card number').fill('4242 4242 4242 4242')
    await page.getByLabel('Name on card').fill('KATI KARU')
    await page.getByLabel('Expiry (MM/YY)').fill('12/30')
    await page.getByLabel('CVV').fill('123')
    await page.getByRole('button', { name: /^Pay / }).click()
    await expect(page).toHaveURL(/\/tickets\/\d+$/)
    await expect(page.getByText('Show this QR code at the entrance')).toBeVisible()
    await expect(page.getByText('Paid with VISA •••• 4242')).toBeVisible()
  })

  await test.step('the ticket waits in My tickets', async () => {
    const ticketUrl = page.url()
    await page.goto('/tickets')
    await expect(page.getByText(film!.title).first()).toBeVisible()
    await page.goto(ticketUrl)
  })

  await test.step('return the ticket', async () => {
    await page.getByRole('button', { name: 'Refund ticket' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Refund ticket' }).click()
    await expect(page.getByText('Ticket refunded')).toBeVisible()
    await expect(page.getByText('Refunded').first()).toBeVisible()
  })

  await test.step('download my data, then delete the account', async () => {
    await page.goto('/profile')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download my data' }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(/^seanss-data-\d{4}-\d{2}-\d{2}\.json$/)
    const data = JSON.parse(await readFile(await file.path(), 'utf8'))
    expect(data.account.email).toBe(email)
    expect(data.bookings).toHaveLength(1)
    expect(data.bookings[0].status).toBe('REFUNDED')
    expect(data.bookings[0].payments.map((p: { type: string }) => p.type)).toEqual(['CHARGE', 'REFUND'])

    await page.getByRole('button', { name: 'Delete account' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Your password').fill(password)
    await dialog.getByRole('button', { name: 'Delete for good' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByText('Your account is deleted')).toBeVisible()
    await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible()
  })

  await test.step('the old password no longer works', async () => {
    await page.goto('/login')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByText('Wrong email or password')).toBeVisible()
  })
})
