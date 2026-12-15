// Retakes the screenshots in public/guide by walking through the app like a real user.
// Needs Chrome, plus two tools that are not project dependencies:
//   npm install --no-save playwright-core sharp
//   npm run build && npx vite preview --port 5290
//   node scripts/make-guide-shots.mjs http://localhost:5290/
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const url = process.argv[2] ?? 'http://localhost:5290/'
const out = 'public/guide'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
const problems = []

async function phone(userAgent = ANDROID) {
  // serviceWorkers are blocked so every run shows the build being served, not a cached one.
  const ctx = await browser.newContext({ userAgent, viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'en-ZA', reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  await page.goto(url)
  return page
}
async function shot(page, name) {
  await page.addStyleTag({ content: '.demo-banner, .toast { display: none !important } * { caret-color: transparent !important; scrollbar-width: none }' })
  await page.waitForTimeout(500)
  const png = await page.screenshot()
  await sharp(png).resize({ width: 600 }).webp({ quality: 82 }).toFile(`${out}/${name}.webp`)
  console.log(name)
}
const go = (page, hash) => page.evaluate((h) => { location.hash = h }, hash).then(() => page.waitForTimeout(500))
const tap = (page, name, exact = true) => page.getByRole('button', { name, exact }).click()

// 1. iPhone install screen
const iphone = await phone(IPHONE)
await shot(iphone, 'install')

// 2. First setup and the lock screen
const fresh = await phone()
await fresh.getByLabel('Business name').fill("Tari's Boutique")
await fresh.getByLabel('Choose a PIN (4 to 6 numbers)').fill('2468')
await fresh.getByLabel('Type the PIN again').fill('2468')
await shot(fresh, 'setup')
await tap(fresh, 'Start')
await fresh.getByText("Let's get started").waitFor()
await fresh.reload()
await fresh.getByText('Enter your PIN').waitFor()
await tap(fresh, '2')
await tap(fresh, '4')
await shot(fresh, 'lock')

// 3. Everything else, on top of the sample data
const page = await phone()
await tap(page, 'Just looking? Try the demo')
await page.getByText('Still owed to you').waitFor()
await go(page, '/settings')
await page.getByLabel('Business name').fill("Tari's Boutique")
await page.getByLabel('Business name').blur()
await page.waitForTimeout(400)

await go(page, '/clients/new')
await page.getByLabel('Name or nickname').fill('Rumbi')
await page.getByLabel('Phone (optional)').fill('+27 82 000 0000')
await page.getByLabel('Notes (optional)').fill('Size M. Prefers WhatsApp.')
await shot(page, 'client')
await tap(page, 'Save', false)
await page.waitForTimeout(600)

await go(page, '/shipments/new')
await page.getByLabel('Name', { exact: true }).fill('Christmas cart')
await shot(page, 'shipment')
await page.getByLabel('Paid to the store').fill('1080')
await tap(page, 'Save', false)
await page.getByText("+ Add a client's order").click()
await page.getByLabel('Client', { exact: true }).selectOption({ label: 'Rumbi' })
await page.getByLabel("Client's cart total").fill('1200')
await page.getByText('Client pays').scrollIntoViewIfNeeded()
await page.evaluate(() => scrollTo(0, 190))
await shot(page, 'order')
await tap(page, 'Save', false)
await page.waitForTimeout(700)
if (!page.url().includes('/orders/')) await page.getByRole('link', { name: /Rumbi/ }).click()
await page.getByRole('link', { name: 'Record payment' }).click()
await page.getByLabel('Amount received').fill('600')
await page.evaluate(() => scrollTo(0, 9999))
await shot(page, 'payment')
await tap(page, 'Save', false)
await page.waitForTimeout(700)
await shot(page, 'order-paid')
await tap(page, 'Cancel this order')
await shot(page, 'cancel')
await page.keyboard.press('Escape')

await go(page, '/shipments')
await page.getByRole('link', { name: /Takealot December/ }).click()
await page.waitForTimeout(400)
await shot(page, 'shipment-detail')
await tap(page, '+ Add a cost')
await shot(page, 'cost')
await page.keyboard.press('Escape')
await go(page, '/owed')
await shot(page, 'owed')
await go(page, '/clients')
await page.getByRole('link', { name: /Chipo/ }).click()
await page.waitForTimeout(400)
await shot(page, 'client-detail')
await go(page, '/stats')
await shot(page, 'stats')
await go(page, '/settings')
await tap(page, 'Back up now')
await shot(page, 'backup')
await page.keyboard.press('Escape')
await go(page, '/')
await shot(page, 'home')

// The wide picture in the computer install dialog
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-ZA', reducedMotion: 'reduce', serviceWorkers: 'block' })
const desk = await ctx.newPage()
await desk.goto(url)
await tap(desk, 'Just looking? Try the demo')
await desk.getByText('Still owed to you').waitFor()
await desk.addStyleTag({ content: '.demo-banner { display: none !important }' })
await desk.waitForTimeout(500)
await sharp(await desk.screenshot()).webp({ quality: 82 }).toFile(`${out}/wide.webp`)

await browser.close()
if (problems.length) {
  console.error('Errors seen in the app:\n' + problems.join('\n'))
  process.exit(1)
}
