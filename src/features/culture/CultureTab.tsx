import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, DatabaseZap, Lock, Lightbulb, RotateCw } from 'lucide-react'
import { TOPICS_BY_ID } from '../../data/generalKnowledgeTopics'
import { useApp } from '../../context/AppContext'
import { pickTopic } from '../../lib/culture'
import { fmt } from '../../lib/dates'
import { db, getTable, useTable, useTableMissing } from '../../lib/store'
import { Button, Card, Empty, Spinner } from '../../components/ui'
import { WeekStrip } from '../../components/WeekStrip'
import { ScratchCard } from './ScratchCard'
import { TopicContent } from './TopicContent'
import { LearningNote } from './LearningNote'
import { CultureStats } from './CultureStats'
import { CultureArchive } from './CultureArchive'
import type { CultureLog, ISODate } from '../../lib/types'

/**
 * Aynı gün için tek bir istek: React Strict Mode'un çift effect çalıştırması veya
 * bileşenin yeniden bağlanması ikinci bir INSERT göndermez, aynı Promise paylaşılır.
 */
const pendingByDate = new Map<ISODate, Promise<CultureLog>>()

function ensureDailyLog(date: ISODate): Promise<CultureLog> {
  const existing = pendingByDate.get(date)
  if (existing) return existing
  const t = pickTopic(date, getTable('daily_culture_logs'))
  const p = db
    .insertIfAbsent(
      'daily_culture_logs',
      { date, topic_id: t.id, topic_title: t.title, topic_category: t.category },
      'user_id,date',
      { date },
    )
    .finally(() => pendingByDate.delete(date))
  pendingByDate.set(date, p)
  return p
}

const errorText = (e: unknown) => {
  const err = e as { code?: string; message?: string }
  if (err?.code === 'PGRST204' || /column/i.test(err?.message ?? ''))
    return 'Veritabanı tablosu uygulamanın beklediği yapıda değil. supabase-schema.sql dosyasını Supabase SQL Editor’da yeniden çalıştır.'
  if (err?.code === '23505') return 'Tabloda bugüne ait çakışan bir kayıt var (fazladan tekil kısıt). supabase-schema.sql dosyasını yeniden çalıştır.'
  return err?.message ?? 'Bilinmeyen hata'
}

export function CultureTab() {
  const { selectedDate, today } = useApp()
  const logs = useTable('daily_culture_logs')
  const missing = useTableMissing('daily_culture_logs')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attempted = useRef<string | null>(null)

  const log = logs.find((l) => l.date === selectedDate)
  const topic = log ? TOPICS_BY_ID[log.topic_id] : undefined
  const marks = useMemo(() => new Set(logs.filter((l) => l.learned).map((l) => l.date)), [logs])

  const createToday = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await ensureDailyLog(today)
    } catch (e) {
      console.error('Kültür kartı oluşturulamadı:', e)
      setError(errorText(e))
    } finally {
      setLoading(false) // hata da olsa yükleme durumu asla takılı kalmaz
    }
  }, [today])

  // Bugünün kartı yoksa: daha önce gösterilmemiş yeni bir konu ata (gün başına tek deneme; tekrar için buton)
  useEffect(() => {
    if (missing || selectedDate !== today || log || attempted.current === today) return
    attempted.current = today
    createToday()
  }, [missing, selectedDate, today, log, createToday])

  // Kayıt var ama konu havuzda yok (ör. başka bir araçla oluşturulmuş): kazınmadıysa yeni konu ata
  const repairing = useRef<string | null>(null)
  useEffect(() => {
    if (!log || topic || log.scratched || repairing.current === log.id) return
    repairing.current = log.id
    const t = pickTopic(log.date, logs.filter((l) => l.id !== log.id))
    db.update('daily_culture_logs', log.id, { topic_id: t.id, topic_title: t.title, topic_category: t.category }).catch((e) =>
      setError(errorText(e)),
    )
  }, [log, topic, logs])

  if (missing)
    return (
      <div className="space-y-3">
        <Card>
          <Empty icon={<DatabaseZap />} text="Genel Kültür modülü için veritabanı tablosu henüz oluşturulmamış.">
            <p className="text-xs text-ink-3">
              <code>supabase-schema.sql</code> dosyasını Supabase SQL Editor’da çalıştırıp sayfayı yenile.
            </p>
          </Empty>
        </Card>
      </div>
    )

  const retry = () => {
    repairing.current = null
    if (log && !topic) {
      setError(null)
      const t = pickTopic(log.date, logs.filter((l) => l.id !== log.id))
      db.update('daily_culture_logs', log.id, { topic_id: t.id, topic_title: t.title, topic_category: t.category }).catch((e) => setError(errorText(e)))
    } else createToday()
  }

  return (
    <div className="space-y-3">
      <WeekStrip marks={marks} />

      {error && selectedDate === today && !(log && topic) ? (
        <Card>
          <Empty icon={<AlertTriangle />} text="Günün kartı hazırlanamadı.">
            <p className="max-w-sm text-xs text-ink-3">{error}</p>
            <Button size="sm" onClick={retry} disabled={loading}>
              <RotateCw />
              Tekrar dene
            </Button>
          </Empty>
        </Card>
      ) : log && topic ? (
        <>
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-ink-3 uppercase">
              <Lightbulb className="size-3.5" />
              {selectedDate === today ? 'Günün Sürpriz Konusu' : `${fmt(selectedDate, 'd MMMM')} konusu`}
            </h2>
            {!log.scratched && (
              <button
                onClick={() => db.update('daily_culture_logs', log.id, { scratched: true, scratched_at: new Date().toISOString() })}
                className="text-xs text-ink-3 underline-offset-2 hover:text-ink-2 hover:underline"
              >
                Kazımadan aç
              </button>
            )}
          </div>
          <ScratchCard
            key={log.id}
            revealed={log.scratched}
            onReveal={() => db.update('daily_culture_logs', log.id, { scratched: true, scratched_at: new Date().toISOString() })}
          >
            <TopicContent topic={topic} />
          </ScratchCard>
          {log.scratched && <LearningNote key={log.id} log={log} />}
        </>
      ) : selectedDate === today && (loading || (!log && attempted.current !== today) || (log && !topic && !log.scratched)) ? (
        <Card className="flex h-[300px] items-center justify-center">
          <Spinner className="size-5" />
        </Card>
      ) : selectedDate === today && !log ? (
        <Card>
          <Empty icon={<AlertTriangle />} text="Günün kartı hazırlanamadı.">
            <Button size="sm" onClick={retry}>
              <RotateCw />
              Tekrar dene
            </Button>
          </Empty>
        </Card>
      ) : log && !topic ? (
        <Card>
          <Empty icon={<Lock />} text="Bu günün konusu artık konu havuzunda bulunmuyor." />
        </Card>
      ) : (
        <Card>
          <Empty
            icon={<Lock />}
            text={selectedDate > today ? 'Bu kart henüz kilitli. Her gün yeni bir sürpriz konu açılır.' : 'Bu gün için açılmış bir kültür kartı yok.'}
          >
            {selectedDate < today && (
              <Button size="sm" variant="ghost" onClick={() => document.getElementById('culture-archive')?.scrollIntoView({ behavior: 'smooth' })}>
                Arşive göz at
              </Button>
            )}
          </Empty>
        </Card>
      )}

      <CultureStats logs={logs} />
      <div id="culture-archive">
        <CultureArchive logs={logs} />
      </div>
    </div>
  )
}
