import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { celebrate, haptic } from '../../lib/delight'
import { cx } from '../../components/ui'

const REVEAL_AT = 0.45
const BRUSH = 30 // css px

/**
 * HTML5 Canvas kazı-kazan katmanı. Altındaki içerik, yüzeyin %45'i kazınınca tamamen açılır.
 */
export function ScratchCard({ revealed, onReveal, children }: { revealed: boolean; onReveal: () => void; children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const started = useRef(false)
  const lastCheck = useRef(0)
  const done = useRef(revealed)
  const [fading, setFading] = useState(false)
  const [progress, setProgress] = useState(0)

  const paint = useCallback(() => {
    const c = canvas.current
    const w = wrap.current
    if (!c || !w) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const { width, height } = w.getBoundingClientRect()
    c.width = Math.round(width * dpr)
    c.height = Math.round(height * dpr)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'

    // Metalik platin-grafit zemin
    const g = ctx.createLinearGradient(0, 0, width, height)
    g.addColorStop(0, '#3F3F46')
    g.addColorStop(0.45, '#2A2A30')
    g.addColorStop(0.55, '#34343B')
    g.addColorStop(1, '#232327')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, width, height)

    // Çapraz parlama
    const sheen = ctx.createLinearGradient(0, 0, width, height)
    sheen.addColorStop(0.3, 'rgba(255,255,255,0)')
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.07)')
    sheen.addColorStop(0.7, 'rgba(255,255,255,0)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, width, height)

    // İnce doku: rastgele noktacıklar
    for (let i = 0; i < (width * height) / 90; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'
      ctx.fillRect(Math.random() * width, Math.random() * height, 1, 1)
    }

    // Küçük yıldız desenleri
    ctx.fillStyle = 'rgba(228,228,231,0.10)'
    for (let y = 22; y < height; y += 44) {
      for (let x = (y / 44) % 2 ? 22 : 44; x < width; x += 44) star(ctx, x, y, 3)
    }

    // Orta metin
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const cx = width / 2
    const cy = height / 2
    ctx.fillStyle = 'rgba(17,17,19,0.55)'
    roundRect(ctx, cx - 120, cy - 46, 240, 92, 18)
    ctx.fill()
    ctx.fillStyle = '#34D399'
    star(ctx, cx, cy - 22, 6)
    ctx.fillStyle = '#F4F4F5'
    ctx.font = '600 18px Inter, ui-sans-serif, system-ui, sans-serif'
    ctx.fillText('Kazı ve keşfet', cx, cy + 4)
    ctx.fillStyle = '#A1A1AA'
    ctx.font = '500 12px Inter, ui-sans-serif, system-ui, sans-serif'
    ctx.fillText('Parmağınla ya da fareyle yüzeyi kazı', cx, cy + 26)
  }, [])

  useEffect(() => {
    if (revealed) return
    paint()
    const ro = new ResizeObserver(() => !started.current && paint())
    if (wrap.current) ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [revealed, paint])

  const finish = useCallback(() => {
    if (done.current) return
    done.current = true
    setFading(true)
    celebrate(wrap.current, 26)
    window.setTimeout(onReveal, 420)
  }, [onReveal])

  const measure = () => {
    const c = canvas.current
    const ctx = c?.getContext('2d', { willReadFrequently: true })
    if (!c || !ctx) return
    const { data } = ctx.getImageData(0, 0, c.width, c.height)
    let clear = 0
    let total = 0
    for (let i = 3; i < data.length; i += 4 * 24) {
      total++
      if (data[i] < 128) clear++
    }
    if (!total) return
    const p = clear / total
    setProgress(p)
    if (p >= REVEAL_AT) finish()
  }

  const scratch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current
    const ctx = c?.getContext('2d', { willReadFrequently: true })
    if (!c || !ctx || done.current) return
    const r = c.getBoundingClientRect()
    const p = { x: e.clientX - r.left, y: e.clientY - r.top }
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = BRUSH
    ctx.beginPath()
    const from = last.current ?? { x: p.x - 0.1, y: p.y }
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    last.current = p
    const now = performance.now()
    if (now - lastCheck.current > 140) {
      lastCheck.current = now
      measure()
    }
  }

  return (
    <div ref={wrap} className="relative overflow-hidden rounded-2xl">
      <div aria-hidden={!revealed && !fading} className={cx(!revealed && !fading && 'select-none')}>
        {children}
      </div>
      {!revealed && (
        <>
          <canvas
            ref={canvas}
            role="img"
            aria-label="Kazı-kazan kartı. Konuyu görmek için yüzeyi kazı."
            className={cx('absolute inset-0 size-full cursor-grab touch-none transition-opacity duration-500 active:cursor-grabbing', fading && 'pointer-events-none opacity-0')}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              if (!started.current) haptic(6)
              started.current = true
              last.current = null
              scratch(e)
            }}
            onPointerMove={(e) => e.buttons > 0 && scratch(e)}
            onPointerUp={() => {
              last.current = null
              measure()
            }}
            onPointerCancel={() => (last.current = null)}
          />
          {progress > 0.02 && !fading && (
            <div className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-medium text-ink-2 tabular-nums backdrop-blur">
              %{Math.min(100, Math.round((progress / REVEAL_AT) * 100))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fill()
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
