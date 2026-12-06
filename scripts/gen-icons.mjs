// public/icon.svg tasarımının bağımlılıksız PNG karşılıklarını üretir.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const BG = hex('#111113'), CARD = hex('#18181B'), LINE = hex('#2E2E34'), INK = hex('#E4E4E7'), OK = hex('#34D399')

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
const sdRoundRect = (x, y, cx, cy, hw, hh, r) => {
  const qx = Math.abs(x - cx) - hw + r, qy = Math.abs(y - cy) - hh + r
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r
}
const sdSeg = (px, py, ax, ay, bx, by) => {
  const pax = px - ax, pay = py - ay, bax = bx - ax, bay = by - ay
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)))
  return Math.hypot(pax - bax * h, pay - bay * h)
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const cov = (d, s) => Math.max(0, Math.min(1, 0.5 - d / s)) // anti-alias

function render(size, { full = false } = {}) {
  const s = 512 / size
  const pts = [[150, 300], [215, 235], [270, 290], [362, 198]]
  const raw = Buffer.alloc(size * (size * 4 + 1))
  for (let j = 0; j < size; j++) {
    raw[j * (size * 4 + 1)] = 0
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5) * s, y = (j + 0.5) * s
      let a = full ? 1 : cov(sdRoundRect(x, y, 256, 256, 256, 256, 112), s)
      let c = BG
      const dCard = sdRoundRect(x, y, 256, 256, 232, 232, 96)
      c = mix(c, LINE, cov(dCard - 2, s))
      c = mix(c, CARD, cov(dCard + 2, s))
      let dl = Infinity
      for (let k = 0; k < pts.length - 1; k++) dl = Math.min(dl, sdSeg(x, y, ...pts[k], ...pts[k + 1]))
      c = mix(c, INK, cov(dl - 17, s))
      c = mix(c, OK, cov(Math.hypot(x - 362, y - 198) - 26, s))
      const o = j * (size * 4 + 1) + 1 + i * 4
      raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2]; raw[o + 3] = Math.round(a * 255)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ])
}

writeFileSync('public/pwa-192.png', render(192, { full: true }))
writeFileSync('public/pwa-512.png', render(512, { full: true }))
writeFileSync('public/apple-touch-icon.png', render(180, { full: true }))
console.log('ikonlar üretildi')
