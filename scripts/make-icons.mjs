// Generates the PNG app icons in public/ from simple shapes (no dependencies).
// Run with: npm run icons
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const TEAL = [0x12, 0x7c, 0x80], WHITE = [255, 255, 255], CORAL = [0xf2, 0x76, 0x5e]

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const [r, g, b] = pixel((x + 0.5) / size * 64, (y + 0.5) / size * 64)
      const i = y * (size * 3 + 1) + 1 + x * 3
      raw[i] = r; raw[i + 1] = g; raw[i + 2] = b
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const inRoundRect = (x, y, x0, y0, w, h, r) => {
  if (x < x0 || y < y0 || x > x0 + w || y > y0 + h) return false
  const cx = Math.min(Math.max(x, x0 + r), x0 + w - r), cy = Math.min(Math.max(y, y0 + r), y0 + h - r)
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}
const distToSeg = (px, py, ax, ay, bx, by) => {
  const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
  return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)))
}
// Full-bleed design (safe for maskable icons): content kept inside the central 80%.
function pixel(x, y) {
  const s = 0.8, ox = 32 - 32 * s
  const X = (x - ox) / s, Y = (y - ox) / s
  const check = distToSeg(X, Y, 39.5, 46, 42.5, 49) < 1.6 || distToSeg(X, Y, 42.5, 49, 48.5, 43) < 1.6
  if ((X - 44) ** 2 + (Y - 46) ** 2 <= 100) return check ? WHITE : CORAL
  if (inRoundRect(X, Y, 14, 22, 36, 30, 5)) return WHITE
  const d = Math.hypot(X - 32, Y - 19)
  if (Y <= 19 && Math.abs(d - 8) < 2) return WHITE
  if (Y > 19 && Y < 23 && (Math.abs(X - 24) < 2 || Math.abs(X - 40) < 2)) return WHITE
  return TEAL
}
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  writeFileSync(new URL(`../public/${name}`, import.meta.url), png(size, pixel))
}
console.log('Icons written to public/')
