import { useEffect, useMemo, useRef } from 'react'
import { DatabaseZap, Lock, Lightbulb } from 'lucide-react'
import { TOPICS_BY_ID } from '../../data/generalKnowledgeTopics'
import { useApp } from '../../context/AppContext'
import { pickTopic } from '../../lib/culture'
import { fmt } from '../../lib/dates'
import { db, getTable, useTable, useTableStatus } from '../../lib/store'
import { Button, Card, Empty, Spinner } from '../../components/ui'
import { WeekStrip } from '../../components/WeekStrip'
import { ScratchCard } from './ScratchCard'
import { TopicContent } from './TopicContent'
import { LearningNote } from './LearningNote'
import { CultureStats } from './CultureStats'
import { CultureArchive } from './CultureArchive'

export function CultureTab() {
  const { selectedDate, today } = useApp()
  const logs = useTable('daily_culture_logs')
  const tableStatus = useTableStatus('daily_culture_logs')
  const missing = tableStatus === 'missing'
  // Konu ataması yalnızca sunucudan taze veri geldikten sonra: tekrar eden konu / çift kayıt olmasın
  const fresh = tableStatus === 'ready'
  const creating = useRef<string | null>(null)

  const log = logs.find((l) => l.date === selectedDate)
  const topic = log ? TOPICS_BY_ID[log.topic_id] : undefined
  const marks = useMemo(() => new Set(logs.filter((l) => l.learned).map((l) => l.date)), [logs])

  // Bugünün kartı yoksa: daha önce gösterilmemiş yeni bir konu ata (tek sefer)
  useEffect(() => {
    if (!fresh || selectedDate !== today || log || creating.current === today) return
    creating.current = today
    const t = pickTopic(today, getTable('daily_culture_logs'))
    db.insertIfAbsent(
      'daily_culture_logs',
      { date: today, topic_id: t.id, topic_title: t.title, topic_category: t.category },
      'user_id,date',
      { date: today },
    ).catch(() => (creating.current = null))
  }, [fresh, selectedDate, today, log])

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

  return (
    <div className="space-y-3">
      <WeekStrip marks={marks} />

      {log && topic ? (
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
      ) : selectedDate === today ? (
        <Card className="flex h-[300px] items-center justify-center">
          <Spinner className="size-5" />
        </Card>
      ) : (
        <Card>
          <Empty
            icon={<Lock />}
            text={selectedDate > today ? 'Bu kart henüz kilitli. Her gün yeni bir sürpriz konu açılır.' : 'Bu gün için açılmış bir kültür kartı yok.'}
          >
            {selectedDate < today && <Button size="sm" variant="ghost" onClick={() => document.getElementById('culture-archive')?.scrollIntoView({ behavior: 'smooth' })}>Arşive göz at</Button>}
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
