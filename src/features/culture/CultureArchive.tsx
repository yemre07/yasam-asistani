import { useMemo, useState } from 'react'
import { Archive, BookCheck, ChevronDown, CalendarDays, Search, X } from 'lucide-react'
import { CULTURE_CATEGORIES, TOPICS_BY_ID, type CultureCategory } from '../../data/generalKnowledgeTopics'
import { useApp } from '../../context/AppContext'
import { fmt } from '../../lib/dates'
import { Button, Card, CardHeader, Chip, Segmented, cx } from '../../components/ui'
import { CATEGORY_META } from './meta'
import type { CultureLog } from '../../lib/types'

const norm = (s: string) => s.toLocaleLowerCase('tr-TR')

export function CultureArchive({ logs }: { logs: CultureLog[] }) {
  const { setSelectedDate, today } = useApp()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<CultureCategory | 'all'>('all')
  const [scope, setScope] = useState<'learned' | 'all'>('learned')
  const [open, setOpen] = useState<string | null>(null)

  const items = useMemo(() => {
    const query = norm(q.trim())
    return logs
      .filter((l) => (scope === 'learned' ? l.learned : l.scratched || l.learned))
      .filter((l) => l.date <= today)
      .filter((l) => cat === 'all' || l.topic_category === cat)
      .filter((l) => {
        if (!query) return true
        const t = TOPICS_BY_ID[l.topic_id]
        const hay = [l.topic_title, l.topic_category, l.note, t?.summary ?? '', ...(t?.prompts ?? [])].join(' ')
        return norm(hay).includes(query)
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [logs, q, cat, scope, today])

  return (
    <Card>
      <CardHeader icon={<Archive />} title="Öğrenme Arşivi" right={<span className="text-xs text-ink-3 tabular-nums">{items.length} konu</span>} />
      <div className="space-y-2.5 px-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Konu, kategori veya notlarında ara…"
            className="h-10 w-full rounded-xl border border-line bg-card-2 pr-9 pl-9 text-[15px] outline-none placeholder:text-ink-3 focus:border-[#4a4a52]"
          />
          {q && (
            <button aria-label="Aramayı temizle" onClick={() => setQ('')} className="absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-3 hover:text-ink">
              <X className="size-4" />
            </button>
          )}
        </div>
        <Segmented
          value={scope}
          onChange={setScope}
          options={[
            { value: 'learned', label: 'Öğrenilenler' },
            { value: 'all', label: 'Açılan tüm kartlar' },
          ]}
        />
        <div className="scrollbar-none -mx-3 flex gap-1.5 overflow-x-auto px-3">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>
            Tümü
          </Chip>
          {CULTURE_CATEGORIES.map((c) => {
            const Icon = CATEGORY_META[c].icon
            return (
              <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
                <Icon />
                {CATEGORY_META[c].short}
              </Chip>
            )
          })}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="px-4 pb-4 text-[13px] text-ink-3">
          {logs.some((l) => l.learned) || q || cat !== 'all' ? 'Bu filtreye uyan konu yok.' : 'İlk konunu öğrendiğinde burada birikmeye başlayacak.'}
        </p>
      ) : (
        <ul className="border-t border-line">
          {items.map((l) => {
            const t = TOPICS_BY_ID[l.topic_id]
            const meta = CATEGORY_META[l.topic_category as CultureCategory]
            const Icon = meta?.icon ?? Archive
            const isOpen = open === l.id
            return (
              <li key={l.id} className="border-b border-line last:border-b-0">
                <button onClick={() => setOpen(isOpen ? null : l.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-card-2">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-card-2 text-ink-2">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{l.topic_title || t?.title}</div>
                    <div className="flex items-center gap-1.5 text-xs text-ink-3">
                      {fmt(l.date, 'd MMM yyyy')}
                      {l.learned && (
                        <span className="inline-flex items-center gap-0.5 text-ok">
                          · <BookCheck className="size-3" /> öğrenildi
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronDown className={cx('size-4 text-ink-3 transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="anim-fade space-y-3 px-4 pb-4">
                    {t && <p className="text-[13px] leading-relaxed text-ink-2">{t.summary}</p>}
                    {l.note ? (
                      <div className="rounded-xl border border-line bg-card-2 p-3">
                        <div className="mb-1 text-[11px] font-semibold tracking-wider text-ink-3 uppercase">Notum</div>
                        <p className="text-[14px] leading-relaxed whitespace-pre-wrap">{l.note}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-ink-3 italic">Bu konu için not yazılmamış.</p>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setSelectedDate(l.date)}>
                      <CalendarDays />
                      O güne git
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
