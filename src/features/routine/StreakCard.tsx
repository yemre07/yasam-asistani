import { useState } from 'react'
import { Award, Flame, Pencil, RotateCcw } from 'lucide-react'
import { STREAK_MILESTONES, haptic, milestoneLabel, useCountUp } from '../../lib/delight'
import { useApp } from '../../context/AppContext'
import { DAY_SHORT, fmt, weekDays } from '../../lib/dates'
import { db, useTable } from '../../lib/store'
import { streakDays } from '../../lib/stats'
import { toast } from '../../lib/toast'
import { Button, Card, IconButton, cx } from '../../components/ui'
import type { Habit } from '../../lib/types'

export function StreakCard({ habit, onEdit }: { habit: Habit; onEdit: () => void }) {
  const { today, selectedDate } = useApp()
  const resets = useTable('habit_resets').filter((r) => r.habit_id === habit.id)
  const [confirm, setConfirm] = useState(false)

  const days = streakDays(habit, today)
  const best = Math.max(days, ...resets.map((r) => r.days))
  const shown = useCountUp(days)
  const next = STREAK_MILESTONES.find((m) => m > days) ?? days + 100
  const prevM = [...STREAK_MILESTONES].reverse().find((m) => m <= days) ?? 0
  const progress = (days - prevM) / (next - prevM)
  const badge = milestoneLabel(days)
  const created = habit.created_at.slice(0, 10)
  const resetDays = new Set(resets.map((r) => r.date))
  const week = weekDays(selectedDate)

  const reset = async () => {
    setConfirm(false)
    haptic(20)
    await db.insert('habit_resets', { habit_id: habit.id, date: today, days })
    await db.update('habits', habit.id, { streak_start: today })
    toast('Seri sıfırlandı. Yeniden başla!', 'info')
  }

  return (
    <Card className="px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-[15px] font-medium">{habit.name}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[34px] leading-none font-semibold tracking-tight tabular-nums">{shown}</span>
            <span className="text-sm text-ink-2">gündür aksatmıyorum</span>
          </div>
          <div className="mt-1.5 text-xs text-ink-3">
            {fmt(habit.streak_start, 'd MMM yyyy')} tarihinden beri · En iyi: {best} gün
          </div>
          {badge && (
            <span className="anim-badge mt-2 inline-flex h-6 items-center gap-1 rounded-full border border-ok/30 bg-ok/10 px-2 text-[11px] font-semibold text-ok">
              <Award className="size-3" />
              {badge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Flame className={cx('size-5', days >= 7 ? 'text-ok' : 'text-ink-3')} />
          <IconButton label="Düzenle" onClick={onEdit} className="size-8">
            <Pencil />
          </IconButton>
        </div>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-[11px] text-ink-3">
          <span>Sonraki hedef: {next} gün</span>
          <span className="tabular-nums">{next - days} gün kaldı</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-card-2">
          <div className="h-full rounded-full bg-gradient-to-r from-ok/60 to-ok transition-all duration-700" style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {week.map((d, i) => {
          const state = d > today || d < created ? 'none' : resetDays.has(d) ? 'reset' : 'ok'
          return (
            <div key={d} className="flex flex-col items-center gap-1">
              <div
                className={cx(
                  'h-1.5 w-full rounded-full',
                  state === 'ok' && 'bg-ok/80',
                  state === 'reset' && 'bg-bad/80',
                  state === 'none' && 'bg-card-2',
                )}
              />
              <span className="text-[10px] text-ink-3">{DAY_SHORT[i]}</span>
            </div>
          )
        })}
      </div>

      <div className="mt-3 flex justify-end gap-2">
        {confirm ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Vazgeç
            </Button>
            <Button size="sm" variant="danger" onClick={reset}>
              Evet, sıfırla
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>
            <RotateCcw />
            Sıfırla
          </Button>
        )}
      </div>
    </Card>
  )
}
