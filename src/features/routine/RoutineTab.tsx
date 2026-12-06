import { useMemo, useState } from 'react'
import { ListChecks, Plus } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { useTable } from '../../lib/store'
import { Button, Card, Empty } from '../../components/ui'
import { WeekStrip } from '../../components/WeekStrip'
import { HabitEditor } from './HabitEditor'
import { StreakCard } from './StreakCard'
import { WeeklyHabitCard } from './WeeklyHabitCard'
import type { Habit } from '../../lib/types'

export function RoutineTab() {
  const { selectedDate } = useApp()
  const habits = useTable('habits')
  const logs = useTable('habit_logs')
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)

  const list = useMemo(
    () => habits.filter((h) => !h.archived).sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at)),
    [habits],
  )
  const streaks = list.filter((h) => h.kind === 'streak')
  const weekly = list.filter((h) => h.kind === 'weekly')

  const marks = useMemo(() => new Set(logs.map((l) => l.date)), [logs])

  return (
    <div className="space-y-3">
      <WeekStrip marks={marks} />

      {list.length === 0 && (
        <Card>
          <Empty icon={<ListChecks />} text="Henüz alışkanlık yok. İlkini ekleyerek başla." />
        </Card>
      )}

      {streaks.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 pt-1 text-xs font-medium tracking-wide text-ink-3 uppercase">Kesintisiz Seriler</h2>
          {streaks.map((h) => (
            <StreakCard key={h.id} habit={h} onEdit={() => setEditing(h)} />
          ))}
        </section>
      )}

      {weekly.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 pt-1 text-xs font-medium tracking-wide text-ink-3 uppercase">Haftalık Hedefler</h2>
          {weekly.map((h) => (
            <WeeklyHabitCard key={h.id} habit={h} weekOf={selectedDate} onEdit={() => setEditing(h)} />
          ))}
        </section>
      )}

      <Button className="w-full" onClick={() => setEditing('new')}>
        <Plus />
        Alışkanlık Ekle
      </Button>

      <HabitEditor
        key={editing === 'new' ? 'new' : editing?.id ?? 'none'}
        habit={editing === 'new' ? null : editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
        nextOrder={list.length}
      />
    </div>
  )
}
