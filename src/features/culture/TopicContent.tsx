import { Clock3, Search } from 'lucide-react'
import type { CultureTopic } from '../../data/generalKnowledgeTopics'
import { CATEGORY_META } from './meta'

/** Kartın altında saklanan / açılan konu içeriği */
export function TopicContent({ topic }: { topic: CultureTopic }) {
  const Icon = CATEGORY_META[topic.category].icon
  return (
    <div className="relative rounded-2xl border border-line bg-card px-5 pt-5 pb-5">
      <div className="pointer-events-none absolute -top-20 -left-16 size-56 rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.10),transparent_65%)]" />
      <div className="relative flex flex-wrap items-center gap-2">
        <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-line bg-card-2 px-2.5 text-[11px] font-semibold text-ink-2">
          <Icon className="size-3.5" />
          {topic.category}
        </span>
        <span className="inline-flex h-6 items-center gap-1 rounded-full px-1 text-[11px] text-ink-3">
          <Clock3 className="size-3" />
          15-30 dk
        </span>
      </div>
      <h3 className="relative mt-3 text-[21px] leading-tight font-semibold tracking-tight text-balance">{topic.title}</h3>
      <p className="relative mt-2.5 text-[15px] leading-relaxed text-ink-2">{topic.summary}</p>

      <div className="relative mt-4 rounded-xl border border-line bg-card-2 p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-ink-3 uppercase">
          <Search className="size-3.5" />
          Araştırma Rehberi
        </div>
        <ol className="space-y-2">
          {topic.prompts.map((p, i) => (
            <li key={i} className="flex gap-2.5 text-[14px] leading-snug">
              <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-bg">{i + 1}</span>
              <span>{p}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
