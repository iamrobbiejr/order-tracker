// Draws every app icon, iPhone launch screen and the link preview image from one SVG drawing.
// Needs sharp, which is not a project dependency:
//   npm install --no-save sharp
//   npm run icons
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const pub = new URL('../public/', import.meta.url)
const file = (name) => new URL(name, pub)
mkdirSync(file('splash/'), { recursive: true })

// The drawing: a shopping bag with a "done" badge, on a 64 x 64 grid. Its visual centre is (34, 32.5).
const bag = (line, badge, tick, gap) => `
  <path d="M24 24v-5a8 8 0 0 1 16 0v5" fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round"/>
  <rect x="14" y="22" width="36" height="30" rx="6" fill="${line}"/>
  ${gap ? `<circle cx="44" cy="46" r="12" fill="${gap}"/>` : ''}
  <circle cx="44" cy="46" r="10" fill="${badge}"/>
  <path d="M39.5 46.2l3.1 3.1 6-6.2" fill="none" stroke="${tick}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`
const art = (scale) => `<g transform="translate(32 32) scale(${scale}) translate(-34 -32.5)">${bag('#fff', '#F2765E', '#fff', '#0F5560')}</g>`
const defs = `<defs><radialGradient id="g" cx="0.8" cy="0" r="1.1"><stop offset="0" stop-color="#1B7583"/><stop offset="0.75" stop-color="#0F5560"/></radialGradient></defs>`
const icon = (scale, radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${defs}<rect width="64" height="64" rx="${radius}" fill="url(#g)"/>${art(scale)}</svg>`

const render = (svg, size) => sharp(Buffer.from(svg), { density: (72 * size) / 64 }).resize(size, size).png({ compressionLevel: 9 })
const rounded = icon(0.92, 14) // browsers and desktops show this as it is
const square = icon(0.9, 0) // iPhone rounds the corners itself
const maskable = icon(0.74, 0) // Android may crop to a circle: everything stays inside the central 80%

writeFileSync(file('favicon.svg'), rounded)
for (const size of [192, 512]) {
  writeFileSync(file(`icon-${size}.png`), await render(rounded, size).toBuffer())
  writeFileSync(file(`icon-maskable-${size}.png`), await render(maskable, size).flatten({ background: '#0F5560' }).toBuffer())
}
writeFileSync(file('apple-touch-icon.png'), await render(square, 180).flatten({ background: '#0F5560' }).toBuffer())

// Android 13+ themed icons: one colour, the phone tints it. The badge is cut out of the bag.
const mono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <mask id="m"><rect width="64" height="64" fill="#fff"/><circle cx="44" cy="46" r="12" fill="#000"/></mask>
  <g transform="translate(32 32) scale(0.74) translate(-34 -32.5)">
    <g mask="url(#m)"><path d="M24 24v-5a8 8 0 0 1 16 0v5" fill="none" stroke="#fff" stroke-width="4"/><rect x="14" y="22" width="36" height="30" rx="6" fill="#fff"/></g>
    <path d="M38 46.2l4.4 4.4 8.4-8.8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g></svg>`
writeFileSync(file('icon-monochrome-512.png'), await render(mono, 512).toBuffer())

// favicon.ico for older browsers: PNG images inside an ICO wrapper.
const sizes = [16, 32, 48]
const pngs = await Promise.all(sizes.map((s) => render(rounded, s).toBuffer()))
const head = Buffer.alloc(6 + 16 * sizes.length)
head.writeUInt16LE(1, 2)
head.writeUInt16LE(sizes.length, 4)
let offset = head.length
sizes.forEach((s, i) => {
  const at = 6 + 16 * i
  head[at] = head[at + 1] = s
  head.writeUInt16LE(1, at + 4)
  head.writeUInt16LE(32, at + 6)
  head.writeUInt32LE(pngs[i].length, at + 8)
  head.writeUInt32LE(offset, at + 12)
  offset += pngs[i].length
})
writeFileSync(file('favicon.ico'), Buffer.concat([head, ...pngs]))

// iPhone and iPad launch screens: [CSS width, CSS height, pixel ratio], portrait. iOS only uses an exact match.
const screens = [
  [440, 956, 3], [430, 932, 3], [428, 926, 3], [420, 912, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [402, 874, 3],
  [393, 852, 3], [390, 844, 3], [375, 812, 3], [375, 667, 2],
  [1032, 1376, 2], [1024, 1366, 2], [834, 1210, 2], [834, 1194, 2], [820, 1180, 2], [810, 1080, 2], [744, 1133, 2],
]
const tags = []
for (const [w, h, r] of screens) {
  const W = w * r, H = h * r, size = 112 * r
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#E8ECEF"/></svg>`
  const name = `splash/${W}x${H}.png`
  writeFileSync(file(name), await sharp(Buffer.from(bg)).composite([{ input: await render(rounded, size).toBuffer() }]).png({ palette: true, quality: 90 }).toBuffer())
  tags.push(`    <link rel="apple-touch-startup-image" href="/${name}" media="screen and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" />`)
}
const html = new URL('../index.html', import.meta.url)
writeFileSync(html, readFileSync(html, 'utf8').replace(/(<!-- splash:start[^\n]*\n)[\s\S]*?( *<!-- splash:end -->)/, (_, a, b) => `${a}${tags.join('\n')}\n${b}`))

// Picture shown when the app's link is shared. Uses the Home screenshot from the guide.
const home = readFileSync(new URL('guide/home.webp', pub))
const phone = await sharp(home).resize({ width: 330 }).composite([{ input: Buffer.from('<svg width="330" height="677"><rect width="330" height="677" rx="30"/></svg>'), blend: 'dest-in' }]).png().toBuffer()
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">${defs}<rect width="1200" height="630" fill="url(#g)"/>
  <rect x="742" y="72" width="350" height="700" rx="40" fill="#0B2A30"/></svg>`
const text = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" font-family="Manrope, Segoe UI, Arial, sans-serif" fill="#fff">
  <text x="84" y="318" font-size="74" font-weight="700">Order Tracker</text>
  <text x="84" y="380" font-size="33" fill-opacity="0.88">Clients, orders, payments and</text>
  <text x="84" y="424" font-size="33" fill-opacity="0.88">profit for personal shoppers.</text>
  <text x="84" y="500" font-size="27" font-weight="700" fill="#FBC9BE">Free. Private. Works offline.</text></svg>`
writeFileSync(file('social-preview.png'), await sharp(Buffer.from(card))
  .composite([{ input: await sharp(phone).extract({ left: 0, top: 0, width: 330, height: 548 }).toBuffer(), left: 752, top: 82 }, { input: await render(rounded, 120).toBuffer(), left: 80, top: 100 }, { input: Buffer.from(text), left: 0, top: 0 }])
  .png({ palette: true, quality: 92 }).toBuffer())
console.log('Icons, launch screens and the link preview are in public/')
