import { useEffect, useMemo, useState } from 'react'
import { Camera, Leaf, Plus, Salad, Sparkles } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { fmt } from '../../lib/dates'
import { signedUrls } from '../../lib/photos'
import { CLEAN_TAG, cleanMealsInWeek } from '../../lib/stats'
import { useTable } from '../../lib/store'
import { Button, Card, Empty, Stat } from '../../components/ui'
import { WeekStrip } from '../../components/WeekStrip'
import { MealCard } from './MealCard'
import { MealEditor } from './MealEditor'
import type { Meal } from '../../lib/types'

export function NutritionTab() {
  const { selectedDate } = useApp()
  const meals = useTable('meals')
  const [editing, setEditing] = useState<Meal | 'new' | null>(null)
  const [urls, setUrls] = useState<Record<string, string>>({})

  const dayMeals = useMemo(
    () => meals.filter((m) => m.date === selectedDate).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [meals, selectedDate],
  )
  const marks = useMemo(() => new Set(meals.map((m) => m.date)), [meals])

  useEffect(() => {
    const paths = dayMeals.map((m) => m.photo_path).filter((p): p is string => !!p)
    if (paths.length) signedUrls(paths).then((u) => setUrls((prev) => ({ ...prev, ...u })))
  }, [dayMeals])

  const clean = dayMeals.filter((m) => m.tags.includes(CLEAN_TAG)).length
  const protein = dayMeals.filter((m) => m.tags.includes('Yüksek Protein')).length
  const cheat = dayMeals.filter((m) => m.tags.includes('Kaçamak')).length
  const week = cleanMealsInWeek(meals, selectedDate)

  return (
    <div className="space-y-3">
      <WeekStrip marks={marks} />

      <Card className="p-3">
        <div className="mb-2 flex items-center gap-2 px-1 text-[13px] font-medium text-ink-2">
          <Leaf className="size-4 text-ink-3" />
          {fmt(selectedDate, 'd MMMM')} özeti
          {dayMeals.length >= 2 && clean === dayMeals.length && (
            <span className="anim-badge ml-auto inline-flex items-center gap-1 rounded-full border border-ok/30 bg-ok/10 px-2 py-0.5 text-[11px] font-semibold text-ok">
              <Sparkles className="size-3" />
              Tertemiz bir gün
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Temiz" value={`${clean}/${dayMeals.length}`} sub="öğün" tone={dayMeals.length > 0 && clean === dayMeals.length ? 'ok' : undefined} />
          <Stat label="Protein" value={protein} sub="yüksek" />
          <Stat label="Kaçamak" value={cheat} sub={`hafta: ${week.clean} temiz`} />
        </div>
      </Card>

      <Button variant="primary" className="w-full" onClick={() => setEditing('new')}>
        <Camera />
        Öğün Ekle
      </Button>

      {dayMeals.length === 0 ? (
        <Card>
          <Empty icon={<Salad />} text="Tabağın henüz boş. İlk öğününün fotoğrafını çek.">
            <Button size="sm" onClick={() => setEditing('new')}>
              <Plus />
              İlk öğünü ekle
            </Button>
          </Empty>
        </Card>
      ) : (
        dayMeals.map((m) => <MealCard key={m.id} meal={m} url={m.photo_path ? urls[m.photo_path] : undefined} onEdit={() => setEditing(m)} />)
      )}

      <MealEditor
        key={editing === 'new' ? 'new' : editing?.id ?? 'none'}
        open={editing !== null}
        meal={editing === 'new' ? null : editing}
        existingUrl={editing && editing !== 'new' && editing.photo_path ? urls[editing.photo_path] : undefined}
        onClose={() => setEditing(null)}
      />
    </div>
  )
}
