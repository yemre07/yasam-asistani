import { Beef, Cookie, Leaf } from 'lucide-react'
import { MEAL_TAGS, type MealTag } from '../../lib/types'
import { Chip } from '../../components/ui'

const META: Record<MealTag, { icon: typeof Leaf; tone: 'ok' | 'accent' | 'warn' }> = {
  'Yüksek Protein': { icon: Beef, tone: 'accent' },
  'Temiz Öğün': { icon: Leaf, tone: 'ok' },
  Kaçamak: { icon: Cookie, tone: 'warn' },
}

export function TagChips({ value, onToggle }: { value: string[]; onToggle: (t: MealTag) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {MEAL_TAGS.map((t) => {
        const { icon: Icon, tone } = META[t]
        return (
          <Chip key={t} active={value.includes(t)} tone={tone} onClick={() => onToggle(t)}>
            <Icon />
            {t}
          </Chip>
        )
      })}
    </div>
  )
}

export const toggleTag = (tags: string[], t: string) => {
  if (tags.includes(t)) return tags.filter((x) => x !== t)
  // "Temiz Öğün" ve "Kaçamak" birbirini dışlar
  const rest = t === 'Temiz Öğün' ? tags.filter((x) => x !== 'Kaçamak') : t === 'Kaçamak' ? tags.filter((x) => x !== 'Temiz Öğün') : tags
  return [...rest, t]
}
