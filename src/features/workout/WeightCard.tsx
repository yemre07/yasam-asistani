import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Scale, TrendingDown, TrendingUp } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { fmt, weekDays } from '../../lib/dates'
import { db, useTable } from '../../lib/store'
import { lastNWeeks } from '../../lib/stats'
import { fmtNum, parseNum } from '../../lib/workout'
import { toast } from '../../lib/toast'
import { Button, Card, CardHeader, cx } from '../../components/ui'
import { LineChart } from '../../components/LineChart'

export function WeightCard() {
  const { selectedDate, today } = useApp()
  const isFuture = selectedDate > today
  const weights = useTable('body_weights')
  const entry = weights.find((w) => w.date === selectedDate)
  const [value, setValue] = useState(entry ? String(entry.weight_kg) : '')

  useEffect(() => setValue(entry ? fmtNum(entry.weight_kg) : ''), [entry?.weight_kg, selectedDate]) // eslint-disable-line react-hooks/exhaustive-deps

  const weeks = useMemo(() => {
    return lastNWeeks(selectedDate, 8).map((ws) => {
      const days = weekDays(ws)
      const vals = weights.filter((w) => w.date >= days[0] && w.date <= days[6]).map((w) => w.weight_kg)
      return { label: fmt(ws, 'd MMM'), value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null }
    })
  }, [weights, selectedDate])

  const cur = weeks[weeks.length - 1].value
  const prev = [...weeks.slice(0, -1)].reverse().find((w) => w.value != null)?.value ?? null
  const delta = cur != null && prev != null ? cur - prev : null

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (isFuture) return toast('Gelecek günler için kilo kaydı girilemez', 'error')
    const n = parseNum(value)
    if (!(n > 20 && n < 400)) return toast('Geçerli bir kilo gir (ör. 78,4)', 'error')
    await db.upsert('body_weights', { date: selectedDate, weight_kg: Math.round(n * 100) / 100 }, 'user_id,date')
    toast('Kilo kaydedildi', 'success')
  }

  return (
    <Card>
      <CardHeader
        icon={<Scale />}
        title="Vücut Ağırlığı"
        right={
          delta != null && (
            <span className={cx('flex items-center gap-1 text-xs font-medium tabular-nums text-ink-2')}>
              {delta <= 0 ? <TrendingDown className="size-3.5" /> : <TrendingUp className="size-3.5" />}
              {delta > 0 ? '+' : ''}
              {fmtNum(Math.round(delta * 10) / 10)} kg / hafta
            </span>
          )
        }
      />
      <form onSubmit={save} className="flex items-center gap-2 px-3">
        <div className="relative flex-1">
          <input
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={isFuture}
            placeholder={isFuture ? 'Gelecek gün için girilemez' : `${fmt(selectedDate, 'd MMM')} kilon`}
            className="h-11 w-full rounded-xl border border-line bg-card-2 pr-10 pl-3.5 text-lg font-semibold tabular-nums outline-none placeholder:text-[15px] placeholder:font-normal placeholder:text-ink-3 focus:border-[#4a4a52] disabled:opacity-50"
          />
          <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-ink-3">kg</span>
        </div>
        <Button type="submit" variant="primary" disabled={!value.trim() || isFuture}>
          {entry ? 'Güncelle' : 'Kaydet'}
        </Button>
      </form>
      <div className="px-3 pt-3 pb-2">
        <div className="mb-1 flex items-center justify-between px-1 text-[11px] text-ink-3">
          <span>Son 8 hafta · haftalık ortalama</span>
          {cur != null && <span className="tabular-nums">Bu hafta: {fmtNum(Math.round(cur * 10) / 10)} kg</span>}
        </div>
        <LineChart points={weeks} unit=" kg" />
      </div>
    </Card>
  )
}
