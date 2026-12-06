import { useMemo, useState } from 'react'
import { BarChart3, Quote } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { isSunday } from '../../lib/dates'
import { quoteFor } from '../../lib/quotes'
import { useTable } from '../../lib/store'
import { Card, Button } from '../../components/ui'
import { WeekStrip } from '../../components/WeekStrip'
import { DailyJournal } from './DailyJournal'
import { Scratchpad } from './Scratchpad'
import { WeeklyReview } from './WeeklyReview'
import { DayRing } from './DayRing'

export function TodayTab() {
  const { selectedDate } = useApp()
  const daily = useTable('daily_entries')
  const notes = useTable('scratch_notes')
  const [showReview, setShowReview] = useState(false)

  const marks = useMemo(() => {
    const s = new Set<string>()
    daily.forEach((d) => (d.affirmation || d.gratitude) && s.add(d.date))
    notes.forEach((n) => s.add(n.date))
    return s
  }, [daily, notes])

  const sunday = isSunday(selectedDate)
  const reviewVisible = sunday || showReview

  return (
    <div className="space-y-3">
      <WeekStrip marks={marks} />

      <Card className="relative overflow-hidden px-5 py-5">
        <div className="anim-glow pointer-events-none absolute -top-16 -right-10 size-44 rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.10),transparent_65%)]" />
        <Quote className="absolute top-4 right-4 size-10 text-line" />
        <p className="text-[11px] font-medium tracking-wider text-ink-3 uppercase">Günün Sözü</p>
        <p className="mt-2 pr-8 text-[17px] leading-snug font-medium text-ink">{quoteFor(selectedDate)}</p>
      </Card>

      <DayRing />

      {reviewVisible && <WeeklyReview onClose={sunday ? undefined : () => setShowReview(false)} />}

      <DailyJournal />
      <Scratchpad />

      {!reviewVisible && (
        <Button variant="ghost" className="w-full" onClick={() => setShowReview(true)}>
          <BarChart3 />
          Haftalık Özeti Göster
        </Button>
      )}
    </div>
  )
}
