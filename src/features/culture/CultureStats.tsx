import { GraduationCap } from 'lucide-react'
import { CULTURE_CATEGORIES, GENERAL_KNOWLEDGE_TOPICS } from '../../data/generalKnowledgeTopics'
import { useCountUp } from '../../lib/delight'
import { Card, CardHeader } from '../../components/ui'
import { CATEGORY_META } from './meta'
import type { CultureLog } from '../../lib/types'

export function CultureStats({ logs }: { logs: CultureLog[] }) {
  const learned = logs.filter((l) => l.learned)
  const shown = useCountUp(learned.length)
  const counts = CULTURE_CATEGORIES.map((c) => ({ c, n: learned.filter((l) => l.topic_category === c).length }))
  const max = Math.max(1, ...counts.map((x) => x.n))
  const pct = learned.length / GENERAL_KNOWLEDGE_TOPICS.length

  return (
    <Card>
      <CardHeader icon={<GraduationCap />} title="Bilgi Hazinem" />
      <div className="flex items-end justify-between gap-3 px-4">
        <div>
          <div className="text-[38px] leading-none font-semibold tracking-tight tabular-nums">{shown}</div>
          <div className="mt-1 text-xs text-ink-3">öğrenilen konu</div>
        </div>
        <div className="pb-1 text-right text-xs text-ink-3 tabular-nums">
          Havuz: %{Math.round(pct * 100)} tamamlandı
          <div className="mt-1.5 h-1 w-28 overflow-hidden rounded-full bg-card-2">
            <div className="h-full rounded-full bg-ok transition-all duration-700" style={{ width: `${Math.max(2, pct * 100)}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-1.5 px-4 pt-5 pb-4">
        {counts.map(({ c, n }) => {
          const Icon = CATEGORY_META[c].icon
          return (
            <div key={c} className="flex flex-col items-center gap-1.5" title={`${c}: ${n}`}>
              <div className="flex h-16 w-full items-end justify-center rounded-lg bg-card-2 p-1">
                <div
                  className={n ? 'w-full rounded-md bg-gradient-to-t from-ok/50 to-ok transition-all duration-700' : 'w-full'}
                  style={{ height: `${(n / max) * 100}%`, minHeight: n ? 6 : 0 }}
                />
              </div>
              <Icon className="size-3.5 text-ink-3" />
              <span className="text-[10px] leading-none font-medium text-ink-2 tabular-nums">{n}</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
