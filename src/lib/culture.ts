import { CULTURE_CATEGORIES, GENERAL_KNOWLEDGE_TOPICS, type CultureTopic } from '../data/generalKnowledgeTopics'
import { fromISO } from './dates'
import type { CultureLog, ISODate } from './types'

const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const dayNumber = (d: ISODate) => Math.floor(fromISO(d).getTime() / 86_400_000)

/**
 * Günün konusunu seçer:
 * 1) Kategoriler gün gün sırayla döner (dengeli dağılım).
 * 2) Daha önce gösterilmiş hiçbir konu tekrar gelmez.
 * 3) Havuz biterse öğrenilmemiş konular, o da biterse tüm havuz yeniden döner.
 */
export function pickTopic(date: ISODate, logs: CultureLog[]): CultureTopic {
  const shown = new Set(logs.map((l) => l.topic_id))
  const start = dayNumber(date) % CULTURE_CATEGORIES.length

  for (let k = 0; k < CULTURE_CATEGORIES.length; k++) {
    const cat = CULTURE_CATEGORIES[(start + k) % CULTURE_CATEGORIES.length]
    const pool = GENERAL_KNOWLEDGE_TOPICS.filter((t) => t.category === cat && !shown.has(t.id))
    if (pool.length) return pool[hash(`${date}:${cat}`) % pool.length]
  }

  const learned = new Set(logs.filter((l) => l.learned).map((l) => l.topic_id))
  const recent = new Set([...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map((l) => l.topic_id))
  const pool =
    [GENERAL_KNOWLEDGE_TOPICS.filter((t) => !learned.has(t.id) && !recent.has(t.id)), GENERAL_KNOWLEDGE_TOPICS.filter((t) => !recent.has(t.id)), GENERAL_KNOWLEDGE_TOPICS].find(
      (p) => p.length,
    )!
  return pool[hash(date) % pool.length]
}
