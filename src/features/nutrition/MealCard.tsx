import { ImageOff, Pencil } from 'lucide-react'
import { db } from '../../lib/store'
import { Card, IconButton } from '../../components/ui'
import { TagChips, toggleTag } from './TagChips'
import type { Meal } from '../../lib/types'

export function MealCard({ meal, url, onEdit }: { meal: Meal; url?: string; onEdit: () => void }) {
  const time = new Date(meal.created_at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-3 p-3">
        <div className="size-24 shrink-0 overflow-hidden rounded-xl border border-line bg-card-2">
          {meal.photo_path ? (
            url ? (
              <img src={url} alt={meal.name} loading="lazy" className="size-full object-cover" />
            ) : (
              <div className="size-full animate-pulse bg-card-2" />
            )
          ) : (
            <div className="flex size-full items-center justify-center text-ink-3">
              <ImageOff className="size-5" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-[15px] font-medium">{meal.name || 'Öğün'}</div>
              <div className="text-xs text-ink-3 tabular-nums">{time}</div>
            </div>
            <IconButton label="Düzenle" onClick={onEdit} className="-mt-1 -mr-1 size-8">
              <Pencil />
            </IconButton>
          </div>
          {meal.note && <p className="mt-1 line-clamp-2 text-[13px] text-ink-2">{meal.note}</p>}
        </div>
      </div>
      <div className="border-t border-line px-3 py-2.5">
        <TagChips value={meal.tags} onToggle={(t) => db.update('meals', meal.id, { tags: toggleTag(meal.tags, t) })} />
      </div>
    </Card>
  )
}
