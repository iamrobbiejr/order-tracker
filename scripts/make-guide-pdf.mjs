// Prints public/guide.html to public/order-tracker-guide.pdf, so the page and the PDF never drift apart.
// See make-guide-shots.mjs for the tools and preview server it needs.
import { chromium } from 'playwright-core'

const url = new URL('guide.html', process.argv[2] ?? 'http://localhost:5290/').href
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
await page.goto(url)
await page.evaluate(async () => {
  document.querySelectorAll('details').forEach((d) => (d.open = true))
  document.querySelectorAll('img').forEach((i) => (i.loading = 'eager'))
  await Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])
})
await page.pdf({ path: 'public/order-tracker-guide.pdf', preferCSSPageSize: true, printBackground: true, tagged: true, outline: true })
await browser.close()
