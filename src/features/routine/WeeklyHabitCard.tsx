import { Check, Pencil, PartyPopper } from 'lucide-react'
import { celebrate, haptic } from '../../lib/delight'
import { useApp } from '../../context/AppContext'
import { DAY_SHORT, weekDays } from '../../lib/dates'
import { db, useTable } from '../../lib/store'
import { Card, IconButton, cx } from '../../components/ui'
import type { Habit, ISODate } from '../../lib/types'

export function WeeklyHabitCard({ habit, weekOf, onEdit }: { habit: Habit; weekOf: ISODate; onEdit: () => void }) {
  const { today } = useApp()
  const allLogs = useTable('habit_logs')
  const days = weekDays(weekOf)
  const logs = allLogs.filter((l) => l.habit_id === habit.id && l.date >= days[0] && l.date <= days[6])
  const done = logs.length
  const reached = done >= habit.weekly_target
  const pct = Math.min(1, done / habit.weekly_target)

  const toggle = async (d: ISODate, el: HTMLElement) => {
    const existing = logs.find((l) => l.date === d)
    haptic()
    if (!existing && done + 1 === habit.weekly_target) celebrate(el)
    if (existing) await db.remove('habit_logs', existing.id)
    else await db.insert('habit_logs', { habit_id: habit.id, date: d })
  }

  return (
    <Card className="px-4 py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-[15px] font-medium">{habit.name}</div>
          <div className="text-xs text-ink-3">
            {reached ? (
              <span className="anim-badge inline-flex items-center gap-1 text-ok">
                <PartyPopper className="size-3" />
                Haftalık hedef tamam!
              </span>
            ) : (
              `Haftada ${habit.weekly_target} gün · ${habit.weekly_target - done} gün kaldı`
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <span className={cx('text-xl font-semibold tabular-nums', reached ? 'text-ok' : 'text-ink')}>
            {done}/{habit.weekly_target}
          </span>
          <IconButton label="Düzenle" onClick={onEdit} className="size-8">
            <Pencil />
          </IconButton>
        </div>
      </div>

      <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-card-2">
        <div className={cx('h-full rounded-full transition-all', reached ? 'bg-ok' : 'bg-accent')} style={{ width: `${pct * 100}%` }} />
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {days.map((d, i) => {
          const checked = logs.some((l) => l.date === d)
          const future = d > today
          return (
            <button
              key={d}
              disabled={future}
              onClick={(e) => toggle(d, e.currentTarget)}
              className={cx(
                'flex h-11 flex-col items-center justify-center gap-0.5 rounded-xl border text-[10px] font-medium transition active:scale-95 disabled:opacity-30',
                checked ? 'border-ok/50 bg-ok/15 text-ok' : 'border-line bg-card-2 text-ink-3 hover:text-ink-2',
                d === today && !checked && 'border-[#4a4a52]',
              )}
            >
              {checked ? <Check className="anim-pop size-4" strokeWidth={2.6} /> : <span className="size-4" />}
              {DAY_SHORT[i]}
            </button>
          )
        })}
      </div>
    </Card>
  )
}
