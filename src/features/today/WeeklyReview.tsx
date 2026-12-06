import { ClipboardCheck, X } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { fmtWeekRange } from '../../lib/dates'
import { useTable } from '../../lib/store'
import { cleanMealsInWeek, weeklyHabitRate, weeklyWeightChange, workoutsInWeek } from '../../lib/stats'
import { Card, CardHeader, IconButton, Stat } from '../../components/ui'

export function WeeklyReview({ onClose }: { onClose?: () => void }) {
  const { selectedDate, today } = useApp()
  const sessions = useTable('workout_sessions')
  const habits = useTable('habits')
  const logs = useTable('habit_logs')
  const resets = useTable('habit_resets')
  const meals = useTable('meals')
  const weights = useTable('body_weights')

  const workouts = workoutsInWeek(sessions, selectedDate)
  const habit = weeklyHabitRate(habits, logs, resets, selectedDate, today)
  const clean = cleanMealsInWeek(meals, selectedDate)
  const weight = weeklyWeightChange(weights, selectedDate)

  const delta = weight?.delta
  const verdict =
    habit.rate != null && habit.rate >= 0.9 && workouts >= 3
      ? 'Efsane bir hafta. Bu tempoyu koru!'
      : habit.rate != null && habit.rate >= 0.7
        ? 'Sağlam bir hafta, ritmin oturuyor.'
        : workouts > 0 || clean.clean > 0
          ? 'İyi adımlar var. Haftaya bir tık daha.'
          : 'Yeni hafta, temiz sayfa. Küçük başla.'
  const deltaStr = delta == null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg`

  return (
    <Card className="anim-fade">
      <CardHeader
        icon={<ClipboardCheck />}
        title={`Haftalık Karne · ${fmtWeekRange(selectedDate)}`}
        right={
          onClose && (
            <IconButton label="Özeti gizle" onClick={onClose} className="size-8">
              <X />
            </IconButton>
          )
        }
      />
      <p className="px-4 pb-2.5 text-sm text-ink">{verdict}</p>
      <div className="grid grid-cols-2 gap-2 px-3 pb-3">
        <Stat label="Antrenman" value={workouts} sub="bu hafta tamamlanan" />
        <Stat
          label="Alışkanlık"
          value={habit.rate == null ? '—' : `%${Math.round(habit.rate * 100)}`}
          sub={habit.total ? `${habit.done}/${habit.total} hedef` : 'alışkanlık yok'}
          tone={habit.rate != null && habit.rate >= 0.8 ? 'ok' : undefined}
        />
        <Stat label="Temiz Öğün" value={clean.clean} sub={`${clean.total} öğünden`} />
        <Stat label="Kilo Değişimi" value={deltaStr} sub={weight ? `son: ${weight.last.toFixed(1)} kg` : 'ölçüm yok'} />
      </div>
    </Card>
  )
}
