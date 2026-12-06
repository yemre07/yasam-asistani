import { useEffect, useRef } from 'react'
import { Check } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { celebrate } from '../../lib/delight'
import { useTable } from '../../lib/store'
import { Card, cx } from '../../components/ui'

const MESSAGES = [
  'Güne küçük bir adımla başla.',
  'Güzel bir başlangıç, devam!',
  'Yarı yoldasın, harika gidiyorsun.',
  'Bir adım kaldı, bitir şunu!',
  'Ritüelin tamam. Bugün kendine iyi baktın.',
]

/** Günün ritmi: 4 küçük ritüelin tamamlanma halkası */
export function DayRing() {
  const { selectedDate, today } = useApp()
  const daily = useTable('daily_entries')
  const logs = useTable('habit_logs')
  const meals = useTable('meals')
  const ringRef = useRef<SVGSVGElement>(null)
  const prev = useRef<{ date: string; n: number } | null>(null)

  const e = daily.find((d) => d.date === selectedDate)
  const items = [
    { label: 'Olumlama', done: !!e?.affirmation.trim() },
    { label: 'Şükür', done: !!e?.gratitude.trim() },
    { label: 'Alışkanlık', done: logs.some((l) => l.date === selectedDate) },
    { label: 'Öğün', done: meals.some((m) => m.date === selectedDate) },
  ]
  const n = items.filter((i) => i.done).length

  useEffect(() => {
    const p = prev.current
    if (p && p.date === selectedDate && p.n < 4 && n === 4 && selectedDate === today) celebrate(ringRef.current, 28)
    prev.current = { date: selectedDate, n }
  }, [n, selectedDate, today])

  const R = 26
  const C = 2 * Math.PI * R
  const gap = 6
  const seg = C / 4 - gap

  return (
    <Card className="flex items-center gap-4 px-4 py-3.5">
      <svg ref={ringRef} width={64} height={64} viewBox="0 0 64 64" className="shrink-0 -rotate-90">
        {items.map((it, i) => (
          <circle
            key={it.label}
            cx={32}
            cy={32}
            r={R}
            fill="none"
            strokeWidth={6}
            strokeLinecap="round"
            stroke={it.done ? '#34D399' : '#2E2E34'}
            strokeDasharray={`${seg} ${C - seg}`}
            strokeDashoffset={-(i * (C / 4) + gap / 2)}
            style={{ transition: 'stroke .4s ease' }}
          />
        ))}
        <text x={32} y={32} textAnchor="middle" dominantBaseline="central" transform="rotate(90 32 32)" fontSize={15} fontWeight={600} fill="#F4F4F5">
          {n}/4
        </text>
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium tracking-wider text-ink-3 uppercase">Günün Ritmi</p>
        <p className={cx('mt-0.5 text-sm font-medium', n === 4 ? 'text-ok' : 'text-ink')}>{MESSAGES[n]}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((it) => (
            <span
              key={it.label}
              className={cx(
                'inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-medium transition-colors',
                it.done ? 'border-ok/30 bg-ok/10 text-ok' : 'border-line text-ink-3',
              )}
            >
              {it.done && <Check key="c" className="anim-pop size-3" strokeWidth={3} />}
              {it.label}
            </span>
          ))}
        </div>
      </div>
    </Card>
  )
}
