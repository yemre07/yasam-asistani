import { useEffect, useRef, useState } from 'react'

export interface ChartPoint {
  label: string
  value: number | null
}

/** Minimal, bağımlılıksız SVG çizgi grafik */
export function LineChart({ points, height = 120, unit = '' }: { points: ChartPoint[]; height?: number; unit?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(320)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  const vals = points.map((p) => p.value).filter((v): v is number => v != null)
  const padX = 10
  const padTop = 18
  const padBottom = 22
  const innerH = height - padTop - padBottom

  if (vals.length === 0) {
    return (
      <div ref={ref} style={{ height }} className="flex items-center justify-center text-xs text-ink-3">
        Grafik için kilo girişi yap
      </div>
    )
  }

  let min = Math.min(...vals)
  let max = Math.max(...vals)
  if (max - min < 1) {
    const mid = (max + min) / 2
    min = mid - 0.5
    max = mid + 0.5
  }
  const step = points.length > 1 ? (w - padX * 2) / (points.length - 1) : 0
  const x = (i: number) => padX + i * step
  const y = (v: number) => padTop + innerH - ((v - min) / (max - min)) * innerH

  const coords = points.map((p, i) => (p.value == null ? null : ([x(i), y(p.value)] as const)))
  const valid = coords.filter((c): c is readonly [number, number] => c != null)
  const path = valid.map((c, i) => `${i ? 'L' : 'M'}${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(' ')
  const area = valid.length > 1 ? `${path} L${valid[valid.length - 1][0]},${padTop + innerH} L${valid[0][0]},${padTop + innerH} Z` : ''
  const lastIdx = coords.reduce((acc, c, i) => (c ? i : acc), -1)
  const active = hover ?? lastIdx

  return (
    <div ref={ref} className="relative select-none" style={{ height }}>
      <svg width={w} height={height} className="block overflow-visible" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="lc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#E4E4E7" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#E4E4E7" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={padX} x2={w - padX} y1={padTop + innerH} y2={padTop + innerH} stroke="#2E2E34" />
        {area && <path d={area} fill="url(#lc-fill)" />}
        <path d={path} fill="none" stroke="#E4E4E7" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((c, i) =>
          c ? (
            <circle
              key={i}
              cx={c[0]}
              cy={c[1]}
              r={i === active ? 4 : 2.5}
              fill={i === active ? '#34D399' : '#111113'}
              stroke={i === active ? '#34D399' : '#E4E4E7'}
              strokeWidth={1.5}
            />
          ) : null,
        )}
        {points.map((p, i) => (
          <text key={i} x={x(i)} y={height - 4} textAnchor="middle" fontSize={10} fill={i === active ? '#A1A1AA' : '#71717A'}>
            {p.label}
          </text>
        ))}
        {active >= 0 && coords[active] && (
          <text x={coords[active]![0]} y={coords[active]![1] - 9} textAnchor="middle" fontSize={11} fontWeight={600} fill="#F4F4F5">
            {points[active].value!.toFixed(1)}
            {unit}
          </text>
        )}
        {points.map((_, i) => (
          <rect key={i} x={x(i) - step / 2} y={0} width={Math.max(step, 20)} height={height} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
        ))}
      </svg>
    </div>
  )
}
