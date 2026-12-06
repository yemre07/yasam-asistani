import { useEffect, useRef, useState } from 'react'

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Mobilde hafif dokunsal geri bildirim */
export const haptic = (ms: number | number[] = 8) => {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* desteklenmiyor */
  }
}

const COLORS = ['#34D399', '#E4E4E7', '#A7F3D0', '#F4F4F5', '#6EE7B7']

/** Bir öğeden (veya koordinattan) küçük, zarif bir kutlama patlaması */
export function celebrate(from: Element | { x: number; y: number } | null | undefined, count = 22) {
  haptic([10, 40, 14])
  if (reduced()) return
  let x = window.innerWidth / 2
  let y = window.innerHeight / 2
  if (from instanceof Element) {
    const r = from.getBoundingClientRect()
    x = r.left + r.width / 2
    y = r.top + r.height / 2
  } else if (from) {
    ;({ x, y } = from)
  }
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span')
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5
    const dist = 40 + Math.random() * 70
    const size = 4 + Math.random() * 4
    p.className = 'particle'
    p.style.left = `${x}px`
    p.style.top = `${y}px`
    p.style.width = `${size}px`
    p.style.height = `${Math.random() > 0.5 ? size : size * 2.2}px`
    p.style.background = COLORS[i % COLORS.length]
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`)
    p.style.setProperty('--dy', `${Math.sin(angle) * dist + 30}px`)
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 540}deg`)
    p.style.setProperty('--dur', `${650 + Math.random() * 450}ms`)
    document.body.appendChild(p)
    window.setTimeout(() => p.remove(), 1200)
  }
}

/** Sayıyı 0'dan hedefe yumuşakça sayar */
export function useCountUp(target: number, duration = 700) {
  const [v, setV] = useState(reduced() ? target : 0)
  const from = useRef(0)
  useEffect(() => {
    if (reduced()) return setV(target)
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration)
      const e = 1 - Math.pow(1 - k, 3)
      setV(Math.round(a + (target - a) * e))
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])
  return v
}

/** Günün saatine göre selamlama */
export function greeting(d = new Date()) {
  const h = d.getHours()
  if (h >= 5 && h < 12) return 'Günaydın'
  if (h >= 12 && h < 18) return 'İyi günler'
  if (h >= 18 && h < 23) return 'İyi akşamlar'
  return 'İyi geceler'
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365, 500, 1000]
export function milestoneLabel(days: number) {
  if (days >= 365) return `${Math.floor(days / 365)} Yıl`
  if (days >= 100) return '100 Gün'
  if (days >= 30) return `${Math.floor(days / 30)} Ay`
  if (days >= 7) return `${Math.floor(days / 7)} Hafta`
  if (days >= 3) return '3 Gün'
  return null
}
