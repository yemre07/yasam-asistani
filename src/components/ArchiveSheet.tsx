import { useEffect, useMemo, useState } from 'react'
import { CalendarSearch, ChevronRight } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { addWeeksISO, fmtWeekRange, weekDays, weekStartISO } from '../lib/dates'
import { ensureTables, useTable } from '../lib/store'
import { ARCHIVE_TABLES } from '../lib/dataDeps'
import { Button, Input, Sheet, cx } from './ui'
import type { ISODate } from '../lib/types'

const WEEKS_BACK = 13 // ~3 ay

export function ArchiveSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { today, selectedDate, setSelectedDate, backToActiveWeek, isArchive } = useApp()
  const [pick, setPick] = useState<ISODate>('')

  useEffect(() => {
    if (open) ensureTables(ARCHIVE_TABLES)
  }, [open])

  const daily = useTable('daily_entries')
  const sessions = useTable('workout_sessions')
  const meals = useTable('meals')
  const habitLogs = useTable('habit_logs')
  const notes = useTable('scratch_notes')
  const culture = useTable('daily_culture_logs')

  const activity = useMemo(() => {
    const map = new Map<ISODate, number>()
    const add = (d: ISODate) => {
      const w = weekStartISO(d)
      map.set(w, (map.get(w) ?? 0) + 1)
    }
    ;[daily, sessions, meals, habitLogs, notes, culture].forEach((rows) => rows.forEach((r) => add(r.date)))
    return map
  }, [daily, sessions, meals, habitLogs, notes, culture])

  const weeks = useMemo(() => {
    const cur = weekStartISO(today)
    return Array.from({ length: WEEKS_BACK }, (_, i) => addWeeksISO(cur, -(i + 1)))
  }, [today])

  const go = (d: ISODate) => {
    setSelectedDate(d)
    onClose()
  }
  const selWeek = weekStartISO(selectedDate)

  return (
    <Sheet open={open} onClose={onClose} title="Arşiv / Geçmiş">
      <div className="space-y-5">
        {isArchive && (
          <Button variant="primary" className="w-full" onClick={() => (backToActiveWeek(), onClose())}>
            Aktif Haftaya Dön
          </Button>
        )}

        <div className="space-y-2">
          <p className="text-xs font-medium text-ink-2">Belirli bir güne git</p>
          <div className="flex gap-2">
            <Input type="date" value={pick} max={today} onChange={(e) => setPick(e.target.value)} className="flex-1" />
            <Button disabled={!pick} onClick={() => pick && go(pick)}>
              <CalendarSearch />
              Git
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-ink-2">Geçmiş haftalar</p>
          <ul className="overflow-hidden rounded-2xl border border-line">
            {weeks.map((w, i) => {
              const count = activity.get(w) ?? 0
              const days = weekDays(w)
              return (
                <li key={w} className={cx(i > 0 && 'border-t border-line')}>
                  <button
                    onClick={() => go(days[0])}
                    className={cx(
                      'flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-card-2',
                      selWeek === w && 'bg-card-2',
                    )}
                  >
                    <div>
                      <div className="text-sm font-medium">{fmtWeekRange(w)}</div>
                      <div className="text-xs text-ink-3">
                        {i === 0 ? 'Geçen hafta' : `${i + 1} hafta önce`}
                        {count > 0 ? ` · ${count} kayıt` : ' · kayıt yok'}
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-ink-3" />
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="text-xs text-ink-3">Daha eski tarihler için yukarıdaki tarih seçiciyi kullan.</p>
        </div>
      </div>
    </Sheet>
  )
}
